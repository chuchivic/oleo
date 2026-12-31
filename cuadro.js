/* Cuadro: una Superficie partida en losas de 64 × 64.
   Antes de que el pincel toque una losa se guarda cómo estaba: así se deshace.
   Las losas tocadas se van guardando en el aparato (IndexedDB), para seguir otro día. */
window.Cuadro = (() => {
const { Superficie, lim } = Pintura;
const L = 64, B = 8, C = 9, TOPE = 80e6;   // memoria máxima para deshacer, en bytes
const ANCHO = { k: C, h: 1, hs: 1, sec: B, bajo: B, fresco: 1 };
const MOJADO = ['h', 'k', 'fresco', 'sec', 'hs'];
const TIC = 500;                           // reloj de la aguada, en milisegundos

/* ---- almacén ---- */
let abierta = null;                        // la base ya abierta: al cerrar la página no hay tiempo de esperarla
const base = new Promise(listo => {
  try {
    const p = indexedDB.open('oleo', 1);
    p.onupgradeneeded = () => { p.result.createObjectStore('losas'); p.result.createObjectStore('datos'); };
    p.onsuccess = () => listo(abierta = p.result);
    p.onerror = p.onblocked = () => listo(null);
  } catch { listo(null); }
});
/* devuelve false si no se ha podido */
const orden = async (tabla, modo, f) => {
  const db = abierta || await base;
  if (!db) return false;
  return new Promise(listo => {
    try {
      const t = db.transaction(tabla, modo), r = f(t.objectStore(tabla));
      if (modo === 'readwrite') t.commit?.();
      t.oncomplete = () => listo(r?.result ?? null);
      t.onerror = t.onabort = () => listo(false);
    } catch { listo(false); }
  });
};
const datos = {
  lee: n => orden('datos', 'readonly', s => s.get(n)),
  pon: (n, v) => orden('datos', 'readwrite', s => { s.put(v, n); }),
  borra: n => orden('datos', 'readwrite', s => { s.delete(n); }),
  grupo: async p => await orden('datos', 'readonly', s => s.getAll(IDBKeyRange.bound(p, p + '\uffff'))) || []
};
const rango = n => IDBKeyRange.bound([n, 0], [n, 1e9]);

return class Cuadro {
  static datos = datos;
  static olvida(nombre) { return orden('losas', 'readwrite', s => { s.delete(rango(nombre)); }); }

  /* las losas guardadas de un cuadro, [[i, losa]], o null si no se pueden leer */
  static async losas(nombre) {
    const [ll, vv] = await Promise.all([orden('losas', 'readonly', s => s.getAllKeys(rango(nombre))), orden('losas', 'readonly', s => s.getAll(rango(nombre)))]);
    return ll && vv && ll.length === vv.length ? ll.map(([, i], j) => [i, vv[j]]) : null;
  }
  static mete(nombre, losas) { return orden('losas', 'readwrite', s => { for (const [i, o] of losas) s.put(o, [nombre, i]); }); }

  constructor(cv, nombre, W, H, o) {
    this.nombre = nombre;
    this.S = new Superficie(cv, W, H, o);
    this.cols = Math.ceil(W / L);
    this.filas = Math.ceil(H / L);
    this.seco = false;          // ¿se ha secado alguna vez? si no, el fondo no hace falta guardarlo
    this.historia = [];
    this.abierto = null;
    this.sucias = new Set();
    this.frescas = new Set();   // losas con aguada sin secar
    this.magro = false;         // ¿la pincelada de ahora lleva trementina?
    /* bajo: el fondo sin las aguadas, que es hasta donde puede limpiar el trapo */
    if (o.aguada) { this.S.fresco = new Uint16Array(W * H); this.S.bajo = this.S.sec.slice(); this.S.gotas = []; }
    /* la paleta no seca: solo recuerda dónde hay trementina, mientras se evapora */
    if (o.mezclas) { this.S.fresco = new Uint16Array(W * H); this.S.moja2 = new Float32Array(W * H); }
    this.pinta = this.campos = o.aguada ? ['h', 'k', 'fresco'] : ['h', 'k'];
    this.S.antes = (x0, y0, x1, y1) => this.antes(x0, y0, x1, y1);
  }

  /* ---- losas ---- */
  cada(i, f) {                  // f(principio en la superficie, principio en la losa, puntos)
    const { W, H } = this.S, x = i % this.cols * L, y = (i / this.cols | 0) * L, n = Math.min(L, W - x);
    for (let j = 0; j < L && y + j < H; j++) f((y + j) * W + x, j * L, n);
  }
  copia(i, campos) {
    const r = {};
    for (const c of campos) {
      const d = this.S[c], a = ANCHO[c], q = new d.constructor(L * L * a);
      this.cada(i, (s, l, n) => q.set(d.subarray(s * a, (s + n) * a), l * a));
      r[c] = q;
    }
    if (r.h && r.k && !r.h.some(v => v)) { r.h = null; r.k = null; }   // sin pintura no hay color que guardar
    if (r.fresco && !r.fresco.some(v => v)) r.fresco = null;
    return r;
  }
  repone(i, r) {
    const S = this.S;
    if (r.fresco === null) this.cada(i, (s, l, n) => S.fresco.fill(0, s, s + n));
    if (r.fresco) this.frescas.add(i);
    if (r.h === null) this.cada(i, (s, l, n) => S.h.fill(0, s, s + n));
    for (const c in r) if (r[c]) {
      const a = ANCHO[c];
      this.cada(i, (s, l, n) => S[c].set(r[c].subarray(l * a, (l + n) * a), s * a));
    }
    const x = i % this.cols * L, y = (i / this.cols | 0) * L;
    S.sucio(x, y, x + L, y + L);
    this.sucias.add(i);
  }
  antes(x0, y0, x1, y1) {
    const c = v => lim(v / L | 0, 0, this.cols - 1), f = v => lim(v / L | 0, 0, this.filas - 1);
    for (let y = f(y0); y <= f(y1); y++) for (let x = c(x0); x <= c(x1); x++) {
      const i = y * this.cols + x;
      this.sucias.add(i);
      /* un chorreón que baja con el lápiz ya levantado es de la última pincelada */
      const m = this.abierto || this.chorrea && this.historia.at(-1);
      if (m && !m.has(i)) m.set(i, this.copia(i, this.abierto ? this.campos : MOJADO));
      if (this.magro || this.chorrea) this.frescas.add(i);
    }
  }

  /* ---- deshacer ---- */
  /* magro: con trementina · frota: con el trapo. Los dos cambian también el fondo */
  empieza(magro = false, frota = false) { this.magro = magro; this.campos = frota || magro && this.S.bajo ? MOJADO : this.pinta; this.S.reloj = this.ahora(); this.abierto = new Map(); }
  acaba() {
    const m = this.abierto;
    this.abierto = null;
    if (!m?.size) return;
    this.historia.push(m);
    this.pesa(m);
  }
  pesa(m) {
    m.peso = 0;
    for (const r of m.values()) for (const c in r) m.peso += r[c]?.byteLength || 0;
    let p = this.historia.reduce((a, b) => a + b.peso, 0);
    while (p > TOPE && this.historia.length > 1) p -= this.historia.shift().peso;
  }

  /* ---- la aguada se seca sola ---- */
  ahora() { return (performance.now() / TIC | 0) % 65535 + 1; }
  /* seca la aguada que lleve al menos `edad` milisegundos. Si se acaba el tiempo (ms), devuelve true y sigue en la próxima llamada.
     El secado se apunta en la última pincelada: al deshacerla, vuelve también lo que se secó después */
  orea(edad = 0, tiempo = 1e9) {
    if (!edad && !this.abierto) this.para();
    if (this.abierto || !this.frescas.size) return;
    const S = this.S, { fresco, h, hs } = S, t = this.ahora(), fin = performance.now() + tiempo, m = this.historia.at(-1);
    const pasa = p => fresco[p] && ((t - fresco[p] + 65535) % 65535) * TIC >= edad;
    let toco = false, falta = false;
    for (const i of [...this.frescas]) {
      if (performance.now() > fin) { falta = true; break; }
      let hay = false, queda = false;
      this.cada(i, (s, l, n) => { for (let p = s; p < s + n; p++) if (fresco[p]) { if (pasa(p)) hay = true; else queda = true; } });
      if (!queda) this.frescas.delete(i);
      if (!hay) continue;
      if (m) {
        const r = m.get(i);
        if (!r) m.set(i, this.copia(i, ['h', 'k', 'fresco', 'hs', 'sec']));
        else if (!r.sec) Object.assign(r, this.copia(i, ['hs', 'sec']));
      }
      this.cada(i, (s, l, n) => { for (let p = s; p < s + n; p++) if (pasa(p)) { if (h[p] > .002 && h[p] < .08) S.fija(p, hs[p] + h[p] * .5); else if (h[p] <= .002) h[p] = 0; fresco[p] = 0; } });
      const x = i % this.cols * L, y = (i / this.cols | 0) * L;
      S.sucio(x, y, x + L, y + L);
      this.sucias.add(i); this.seco = toco = true;
    }
    if (toco && m) this.pesa(m);
    return falta;
  }
  /* ---- chorreones: bajan solos, también con el lápiz levantado. Devuelve si siguen ---- */
  corre(ms) {
    if (!this.S.gotas?.length) return false;
    const m = this.historia.at(-1), n = m?.size;
    this.S.reloj = this.ahora(); this.chorrea = true;
    const sigue = this.S.escurre(ms);
    this.chorrea = false;
    if (!this.abierto && m && m.size !== n) this.pesa(m);
    return sigue;
  }
  para() { if (this.S.gotas) this.S.gotas.length = 0; }
  /* se arrepiente de la pincelada que está a medias */
  anula() {
    this.para();
    const m = this.abierto;
    this.abierto = null;
    if (m) for (const [i, r] of m) this.repone(i, r);
  }
  /* un cambio en todo el lienzo; campos: lo que va a cambiar */
  entero(campos, f) {
    this.empieza();
    for (let i = 0; i < this.cols * this.filas; i++) { this.abierto.set(i, this.copia(i, campos)); this.sucias.add(i); }
    f(this.S);
    this.acaba();
  }
  deshace() {
    this.para();
    const m = this.historia.pop();
    if (!m) return false;
    for (const [i, r] of m) this.repone(i, r);
    return true;
  }
  seca() { this.orea(); this.seco = true; this.entero(['h', 'hs', 'sec', 'bajo'].filter(c => this.S[c]), S => { S.seca(); S.bajo?.set(S.sec); }); }
  raspa() { this.orea(); this.entero(['h'], S => S.raspa()); }

  /* ---- guardar: cada banda en un byte (raíz de la reflectancia), el grosor en dos ---- */
  empaqueta(i) {
    const r = this.copia(i, this.seco ? ['h', 'k', 'hs', 'sec', 'bajo'].filter(c => this.S[c]) : ['h', 'k']), o = { sec: r.sec, hs: r.hs };
    if (r.bajo?.some((v, j) => v !== r.sec[j])) o.bajo = r.bajo;
    if (r.h) {
      const c = new Uint8Array(L * L * C), h = new Uint16Array(L * L);
      for (let p = 0; p < L * L; p++) if (r.h[p] > 0) {
        const s = r.k[p * C + B];
        h[p] = Math.min(65535, r.h[p] * 2048);
        c[p * C + B] = Math.round(255 * Math.min(1, s));
        for (let b = 0; b < B; b++) { const q = r.k[p * C + b] / s; c[p * C + b] = Math.round(255 * Math.sqrt(1 + q - Math.sqrt(q * q + 2 * q))); }
      }
      o.c = c; o.h = h;
    }
    return o;
  }
  abre(i, o) {
    const r = { h: null };
    if (o.h) {
      r.h = Float32Array.from(o.h, v => v / 2048);
      r.k = new Float32Array(L * L * C);
      for (let p = 0; p < L * L; p++) if (r.h[p]) {
        const s = r.k[p * C + B] = Math.max(1, o.c[p * C + B]) / 255;
        for (let b = 0; b < B; b++) { const R = (Math.max(1, o.c[p * C + b]) / 255) ** 2; r.k[p * C + b] = (1 - R) ** 2 / (2 * R) * s; }
      }
    }
    if (o.sec) { r.sec = o.sec; r.hs = o.hs; if (this.S.bajo) r.bajo = o.bajo || o.sec; this.seco = true; }
    this.repone(i, r);
  }
  /* devuelve true cuando todo está a salvo. Lo que no se pueda guardar queda pendiente para la próxima */
  async guarda() {
    if (this.abierto) return false;
    const previo = this.enCurso, l = [...this.sucias].map(i => [i, this.empaqueta(i)]);
    this.sucias.clear();
    const p = this.enCurso = l.length ? orden('losas', 'readwrite', s => { for (const [i, o] of l) s.put(o, [this.nombre, i]); }) : previo;
    const antes = await previo, bien = await p;
    if (bien === false && l.length) for (const [i] of l) this.sucias.add(i);
    if (this.enCurso === p) this.enCurso = null;
    if (bien === false) return false;
    return antes === false ? this.guarda() : true;
  }
  /* nombre: si es otro, se trae lo de ese y queda por guardar con el suyo */
  async recupera(nombre = this.nombre) {
    const l = await Cuadro.losas(nombre);
    if (!l?.length) return false;
    for (const [i, o] of l) if (i < this.cols * this.filas) this.abre(i, o);
    if (nombre === this.nombre) this.sucias.clear();
    return true;
  }
  olvida() { this.sucias.clear(); return Cuadro.olvida(this.nombre); }
};
})();
