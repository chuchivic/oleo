/* Copia: los cuadros enteros en un .zip corriente, para guardarlos fuera del navegador y traerlos de vuelta.
   Por cada cuadro: N/cuadro.json (la ficha), N/pintura.bin (sus losas), N/foto.jpg, para verlo sin la app,
   y N/referencia.jpg si tiene foto de referencia. */
window.Copia = (() => {
const CLASES = { sec: Uint8Array, hs: Float32Array, bajo: Uint8Array, c: Uint8Array, h: Uint16Array };
const LARGO = { sec: 32768, hs: 4096, bajo: 32768, c: 36864, h: 4096 };   // 64 × 64 puntos por lo que lleva cada uno
const VERSION = 1;

/* ---- las losas, en un solo bloque: medida del índice, índice y datos ---- */
const junta = losas => {
  const indice = [], trozos = [];
  for (const [i, o] of losas) {
    const campos = Object.keys(CLASES).filter(c => o[c]);
    indice.push([i, campos]);
    for (const c of campos) trozos.push(o[c]);
  }
  let t = JSON.stringify(indice); t += ' '.repeat(-t.length & 3);
  return new Blob([Uint32Array.of(t.length), t, ...trozos]);
};
const separa = (b, n) => {                       // b: ArrayBuffer; n: losas que caben en el cuadro
  const l = new Uint32Array(b, 0, 1)[0], indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l)));
  let p = 4 + l;
  const losas = indice.map(([i, campos]) => {
    if (!Number.isInteger(i) || i < 0 || i >= n) throw Error('losa');
    const o = {};
    for (const c of campos) { const T = Object.hasOwn(CLASES, c) && CLASES[c]; if (!T) throw Error('campo'); const s = LARGO[c] * T.BYTES_PER_ELEMENT; o[c] = new T(b.slice(p, p + s)); if (o[c].length !== LARGO[c]) throw Error('corto'); p += s; }
    if (!o.c !== !o.h || !o.sec !== !o.hs) throw Error('losa');
    return [i, o];
  });
  if (p !== b.byteLength) throw Error('sobra');
  return losas;
};

/* ---- zip ---- */
const TABLA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
const suma = b => { let c = -1; for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
const pasa = (b, T) => new Response(b.stream().pipeThrough(new T('deflate-raw')));
class Zip {
  partes = []; fichas = []; pos = 0;
  async mete(nombre, blob) {
    const crc = suma(new Uint8Array(await blob.arrayBuffer())), z = await pasa(blob, CompressionStream).blob(), n = new TextEncoder().encode(nombre), d = new Date;
    const v = new DataView(new ArrayBuffer(26));
    v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(4, 8, true);
    v.setUint16(6, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, true);
    v.setUint16(8, d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), true);
    v.setUint32(10, crc, true); v.setUint32(14, z.size, true); v.setUint32(18, blob.size, true); v.setUint16(22, n.length, true);
    const fin = new DataView(new ArrayBuffer(14)); fin.setUint32(10, this.pos, true);
    this.fichas.push('PK\x01\x02', Uint8Array.of(20, 0), v, fin, n); this.total = (this.total || 0) + 1;
    this.partes.push('PK\x03\x04', v, n, z); this.pos += 30 + n.length + z.size;
  }
  cierra() {
    const dir = new Blob(this.fichas), v = new DataView(new ArrayBuffer(18));
    v.setUint16(4, this.total, true); v.setUint16(6, this.total, true); v.setUint32(8, dir.size, true); v.setUint32(12, this.pos, true);
    return new Blob([...this.partes, dir, 'PK\x05\x06', v], { type: 'application/zip' });
  }
}
/* devuelve { nombre: () => ArrayBuffer }, y sólo descomprime lo que se pide */
async function lista(f) {
  const cola = new DataView(await f.slice(Math.max(0, f.size - 65557)).arrayBuffer());
  let e = cola.byteLength - 22;
  while (e >= 0 && cola.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('no es un zip');
  const tam = cola.getUint32(e + 12, true), ini = cola.getUint32(e + 16, true), d = new DataView(await f.slice(ini, ini + tam).arrayBuffer()), r = {};
  for (let p = 0; p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50;) {
    const u = q => d.getUint16(p + q, true), w = q => d.getUint32(p + q, true), modo = u(10), crc = w(16), zt = w(20), largo = w(24), pos = w(42);
    r[new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, u(28)))] = async () => {
      if (largo > 6e8 || modo !== 0 && modo !== 8) throw Error('tamaño');
      const c = new DataView(await f.slice(pos, pos + 30).arrayBuffer()), a = pos + 30 + c.getUint16(26, true) + c.getUint16(28, true), z = f.slice(a, a + zt);
      const b = await (modo ? pasa(z, DecompressionStream).arrayBuffer() : z.arrayBuffer());
      if (b.byteLength !== largo || suma(new Uint8Array(b)) !== crc) throw Error('dañado');
      return b;
    };
    p += 46 + u(28) + u(30) + u(32);
  }
  return r;
}

/* fichas: las de los cuadros; losas(id) las trae; referencia(id), su foto de referencia o null; cuenta(n) avisa de por dónde va.
   Antes de darla por buena, la vuelve a leer: una copia que no se abre es peor que ninguna */
async function hace(fichas, losas, referencia, cuenta) {
  const z = new Zip, con = new Set;
  for (const [n, { mini, ...f }] of fichas.entries()) {
    cuenta(n + 1);
    const l = await losas(f.id), c = `${n + 1}/`;
    if (!l) throw Error('no se ha podido leer');
    await z.mete(c + 'cuadro.json', new Blob([JSON.stringify({ oleo: VERSION, ...f })]));
    await z.mete(c + 'pintura.bin', junta(l));
    if (mini) await z.mete(c + 'foto.jpg', new Blob([Uint8Array.from(atob(mini.split(',')[1]), q => q.charCodeAt(0))]));
    const r = await referencia(f.id);
    if (r) { con.add(f.id); await z.mete(c + 'referencia.jpg', new Blob([r])); }
  }
  const b = z.cierra();
  let n = 0;
  for await (const q of lee(b)) if (!q || q.ficha.id !== fichas[n++].id || con.has(q.ficha.id) !== !!q.referencia) throw Error('la copia no se lee bien');
  if (n !== fichas.length) throw Error('la copia no está entera');
  return b;
}
/* da los cuadros de uno en uno; los que están mal salen como null. Nada del archivo se da por bueno sin mirarlo */
async function* lee(archivo) {
  const z = await lista(archivo), l = Object.keys(z).filter(n => /(^|\/)cuadro\.json$/.test(n));
  if (!l.length) throw Error('sin cuadros');
  for (const n of l) {
    let q = null;
    try {
      const c = n.slice(0, -11), f = JSON.parse(new TextDecoder().decode(await z[n]())), { id, W, H, tela } = f;
      if (f.oleo !== VERSION || !/^lienzo(-[a-z0-9]{1,20}){0,6}$/.test(id) || ![W, H].every(v => Number.isInteger(v) && v >= 64 && v <= 6000) || !(f.tocado > 0 && f.tocado < 8e15)) throw Error('ficha');
      const ficha = { id, W, H, tela: String(tela), creado: +f.creado || f.tocado, tocado: f.tocado };
      if (f.visor) ficha.visor = f.visor;       // foto.js y app.js comprueban estos al abrir el cuadro
      if (f.paleta) ficha.paleta = f.paleta;
      if (f.tubos) ficha.tubos = f.tubos;
      if (f.cuadricula) ficha.cuadricula = f.cuadricula;
      const losas = separa(await z[c + 'pintura.bin'](), Math.ceil(W / 64) * Math.ceil(H / 64));
      if (z[c + 'foto.jpg']) {
        const b = new Blob([await z[c + 'foto.jpg']()], { type: 'image/jpeg' });
        ficha.mini = await new Promise(s => { const r = new FileReader; r.onload = () => s(r.result); r.readAsDataURL(b); });
      }
      q = { ficha, losas };
      try { q.referencia = await z[c + 'referencia.jpg']?.(); } catch {}   // sin la foto, el cuadro se recupera igual
    } catch {}
    yield q;
  }
}
return { hace, lee };
})();
