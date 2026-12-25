/* Foto: la foto de referencia, al lado del lienzo. No se pinta encima ni entra en el cuadro.
   También el visor, que elige qué trozo de la foto se ve, y las rayas de la cuadrícula.
   Una foto es { datos: ArrayBuffer con un JPEG, W, H }. Quién la guarda y cuándo, en app.js. */
window.Foto = (() => {
const $ = s => document.querySelector(s);
const { lim } = Pintura;
const LADO = 2048, ZMAX = 8;                    // LADO: lo más que mide guardada, en puntos
const MINIMA = .2, MAXIMA = .75;                // parte del hueco que puede ocupar

/* ---- leer un archivo ---- */
/* la gira como se hizo, la reduce y la deja sin los datos ocultos, como el lugar */
async function prepara(archivo) {
  const b = await createImageBitmap(archivo), e = Math.min(1, LADO / Math.max(b.width, b.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(b.width * e)), height: Math.max(1, Math.round(b.height * e)) }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, c.width, c.height); b.close();
  const j = await new Promise(f => c.toBlob(f, 'image/jpeg', .9));
  if (!j) throw Error('foto');
  return { datos: await j.arrayBuffer(), W: c.width, H: c.height };
}
/* la que viene en una copia de seguridad: null si no se puede ver */
async function revisa(datos) {
  try { const b = await createImageBitmap(new Blob([datos], { type: 'image/jpeg' })), r = { datos, W: b.width, H: b.height }; b.close(); return r; } catch { return null; }
}

/* ---- enseñarla ---- */
const taller = $('#taller'), caja = $('#foto'), img = $('#foto img'), trozo = $('#trozo'), asa = $('#asa');
let foto = null, abierta = true, parte = .4, lienzo = [1, 1], vista = { z: 1, x: 0, y: 0 };
let visor = null, rayas = 0, signo = 1;         // visor: el trozo elegido, { x, y, w } en partes de la foto, o null si es toda; signo: -1 en espejo
let cambio = () => {}, libre = () => true;      // cambio: han tocado el asa; libre: ¿se puede mover ahora?

/* el trozo más grande de la foto con la forma del lienzo, centrado; w y h, en partes de la foto */
const mayor = () => { const w = Math.min(1, foto.H * lienzo[0] / lienzo[1] / foto.W), h = w * alto(); return { x: (1 - w) / 2, y: (1 - h) / 2, w, h }; };
const alto = () => foto.W * lienzo[1] / lienzo[0] / foto.H;   // lo que mide de alto un trozo por cada parte de ancho
const vale = v => !!v && [v.x, v.y, v.w].every(Number.isFinite) && v.w >= mayor().w / ZMAX * .99 && v.x >= -.001 && v.y >= -.001 && v.x + v.w <= 1.001 && v.y + v.w * alto() <= 1.001;
/* lo que se enseña, en puntos de la foto */
const parteDe = () => visor ? [visor.x * foto.W, visor.y * foto.H, visor.w * foto.W, visor.w * alto() * foto.H] : [0, 0, foto.W, foto.H];
/* las rayas parten cada lado en n: la foto y el lienzo se corresponden cuadro a cuadro. borde: también el contorno */
const raya = (svg, n, borde) => {
  const l = []; for (let i = 1; i < n; i++) { const p = i / n * 100 + '%'; l.push(`<line x1="${p}" y1="0" x2="${p}" y2="100%"`, `<line x1="0" y1="${p}" x2="100%" y2="${p}"`); }
  if (n && borde) l.push('<rect width="100%" height="100%"');
  svg.innerHTML = l.map(t => t + '/>').join('') + l.map(t => t + ' class="clara"/>').join('');
};

/* al lado o encima: lo que deje más grandes la foto y el cuadro */
function coloca(W, H) {
  if (W) lienzo = [W, H];
  const ve = !!foto && abierta;
  asa.hidden = !foto; caja.hidden = !ve;
  taller.classList.toggle('cerrada', !ve);
  asa.setAttribute('aria-expanded', ve); asa.setAttribute('aria-label', ve ? 'Esconder la foto' : 'Ver la foto');
  if (!ve) { taller.classList.remove('encima'); return; }
  const w = taller.clientWidth, h = taller.clientHeight;
  if (visor && !vale(visor)) visor = null;
  const cabe = (a, b) => [lienzo, parteDe().slice(2)].reduce((t, [x, y]) => t * Math.min(a / x, b / y), 1);
  taller.classList.toggle('encima', cabe(w, h / 2) > cabe(w / 2, h));
  caja.style.flexBasis = parte * 100 + '%';
  mueve();
}
function mueve() {
  if (!foto) return;
  const w = caja.clientWidth, h = caja.clientHeight, [px, py, pw, ph] = parteDe(), e = Math.min(w / pw, h / ph), a = pw * e, b = ph * e;
  if (vista.z < 1.04) vista = { z: 1, x: 0, y: 0 };
  const { z } = vista, tx = Math.max(0, (a * z - w) / 2), ty = Math.max(0, (b * z - h) / 2);   // x, y: cuánto se aparta del centro, en anchos y altos de foto
  vista.x = lim(vista.x, -tx / a, tx / a); vista.y = lim(vista.y, -ty / b, ty / b);
  Object.assign(trozo.style, { width: a + 'px', height: b + 'px', transform: `translate(-50%,-50%) translate(${vista.x * a}px,${vista.y * b}px) scale(${z * signo},${z})` });
  trozo.style.setProperty('--z', z);
  Object.assign(img.style, { width: foto.W * e + 'px', height: foto.H * e + 'px', left: -px * e + 'px', top: -py * e + 'px' });
  /* sin visor, la cuadrícula va en el trozo que tiene la forma del lienzo */
  const m = visor ? { x: 0, y: 0, w: 1, h: 1 } : mayor(), r = trozo.lastElementChild;
  Object.assign(r.style, { left: m.x * 100 + '%', top: m.y * 100 + '%', width: m.w * 100 + '%', height: m.h * 100 + '%' });
  raya(r, rayas, m.w < .99 || m.h < .99);
}
/* v: su visor; tela: ancho y alto del lienzo al que va, si es otro */
function pon(f, v = null, tela = lienzo) {
  cierraVisor(); lienzo = tela;
  if (img.src) URL.revokeObjectURL(img.src);
  foto = f; visor = v; vista = { z: 1, x: 0, y: 0 };
  if (f) img.src = grande.src = URL.createObjectURL(new Blob([f.datos], { type: 'image/jpeg' })); else for (const i of [img, grande]) i.removeAttribute('src');
  coloca();
}
const abre = si => { abierta = si; coloca(); cambio(abierta, parte); };

/* ---- dos dedos o la rueda acercan; con uno se mueve ---- */
/* medio: el elemento desde cuyo centro se mide; mide() da { a, b, v }: ancho y alto sin zoom, y la vista; pone(v) la cambia */
function dedos(caja, medio, mide, pone) {
  const dedos = new Map;
  let g = null;
  const desde = (x, y) => { const r = medio.getBoundingClientRect(); return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 }; };
  const lee = () => { const l = [...dedos.values()], n = l.length; return { ...desde(l.reduce((t, p) => t + p[0], 0) / n, l.reduce((t, p) => t + p[1], 0) / n), d: n > 1 ? Math.max(20, Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1])) : 0 }; };
  const empieza = () => { g = dedos.size ? { p: lee(), v: { ...mide().v } } : null; };
  /* acerca hasta z: lo que estaba en o pasa a estar en p */
  const acerca = (v, z, o, p) => { const { a, b } = mide(), k = (z = lim(z, 1, ZMAX)) / v.z; pone({ z, x: (p.x - (o.x - v.x * a) * k) / a, y: (p.y - (o.y - v.y * b) * k) / b }); };
  caja.addEventListener('pointerdown', e => { if (e.button || dedos.size > 1 || e.target.closest('button')) return; try { caja.setPointerCapture(e.pointerId); } catch {} dedos.set(e.pointerId, [e.clientX, e.clientY]); empieza(); });
  caja.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); const p = lee(); acerca(g.v, g.p.d ? g.v.z * p.d / g.p.d : g.v.z, g.p, p); });
  for (const t of ['pointerup', 'pointercancel']) caja.addEventListener(t, e => { if (dedos.delete(e.pointerId)) empieza(); });
  caja.addEventListener('wheel', e => { e.preventDefault(); const p = desde(e.clientX, e.clientY), { v } = mide(); acerca(v, v.z * Math.exp(-lim(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? .01 : .002)), p, p); }, { passive: false });
  caja.addEventListener('contextmenu', e => e.preventDefault());
}
dedos(caja, caja, () => ({ a: trozo.offsetWidth, b: trozo.offsetHeight, v: vista }), v => { vista = v; mueve(); });

/* ---- el visor ---- */
/* la ventana no se mueve: se mueve la foto por detrás, y siempre la llena */
const panel = $('#visor'), grande = $('#visor img'), ventana = $('#ventana');
let mira = { z: 1, x: 0, y: 0 }, base = [1, 1], alElegir = () => {};   // base: lo que mide la foto con z 1
function coloVisor() {
  if (panel.hidden) return;
  const w = panel.clientWidth, h = panel.clientHeight, p = $('#visor-pie'), y0 = p.offsetTop + p.offsetHeight + 12, [W, H] = lienzo;
  const e = Math.max(.01, Math.min((w - 32) / W, (h - y0 - 14) / H)), fw = W * e, fh = H * e, x = (w - fw) / 2, y = y0 + (h - 14 - y0 - fh) / 2;
  const a = fw / mayor().w, b = a * foto.H / foto.W;
  base = [a, b];
  mira.x = lim(mira.x, -(a * mira.z - fw) / 2 / a, (a * mira.z - fw) / 2 / a); mira.y = lim(mira.y, -(b * mira.z - fh) / 2 / b, (b * mira.z - fh) / 2 / b);
  Object.assign(ventana.style, { left: x + 'px', top: y + 'px', width: fw + 'px', height: fh + 'px' });
  Object.assign(grande.style, { width: a + 'px', height: b + 'px', transform: `translate(${x + fw / 2 - a / 2 + mira.x * a}px,${y + fh / 2 - b / 2 + mira.y * b}px) scale(${mira.z * signo},${mira.z})` });
  raya(ventana.firstElementChild, rayas);
}
function abreVisor(f) {
  const m = mayor(), v = visor || m, z = m.w / v.w;
  alElegir = f; panel.hidden = false;
  mira = { z, x: (.5 - v.x - v.w / 2) * z * signo, y: (.5 - v.y - v.w * alto() / 2) * z };
  coloVisor(); panel.focus({ preventScroll: true });
}
const cierraVisor = () => { panel.hidden = true; };
const elige = v => { visor = v; vista = { z: 1, x: 0, y: 0 }; cierraVisor(); coloca(); alElegir(v); };
$('#visor-si').onclick = () => { const w = mayor().w / mira.z, h = w * alto(); elige({ x: lim(.5 - mira.x / mira.z * signo - w / 2, 0, 1 - w), y: lim(.5 - mira.y / mira.z - h / 2, 0, 1 - h), w }); };
$('#visor-no').onclick = () => elige(null);
dedos(panel, ventana, () => ({ a: base[0], b: base[1], v: mira }), v => { mira = v; coloVisor(); });
panel.addEventListener('keydown', e => {
  const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] }[e.key], k = { '+': 1.08, '-': 1 / 1.08 }[e.key];
  if (!d && !k) return;
  e.preventDefault(); e.stopPropagation();
  if (d) { mira.x += d[0] * .02; mira.y += d[1] * .02; } else { const z = lim(mira.z * k, 1, ZMAX); mira = { z, x: mira.x * z / mira.z, y: mira.y * z / mira.z }; }
  coloVisor();
});

/* ---- el asa: un toque la esconde o la enseña; arrastrar reparte el sitio ---- */
{
  let de = null, movida = false;
  asa.addEventListener('pointerdown', e => { movida = false; if (e.button || !libre()) return; de = [e.pointerId, e.clientX, e.clientY]; try { asa.setPointerCapture(e.pointerId); } catch {} });
  asa.addEventListener('pointermove', e => {
    if (e.pointerId !== de?.[0]) return;
    if (!movida && Math.hypot(e.clientX - de[1], e.clientY - de[2]) < 8) return;
    movida = true;
    const r = taller.getBoundingClientRect(), p = taller.classList.contains('encima') ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    abierta = p > MINIMA / 2; if (abierta) parte = lim(p, MINIMA, MAXIMA);
    coloca();
  });
  const fin = e => { if (e.pointerId !== de?.[0]) return; de = null; if (movida) cambio(abierta, parte); else if (e.type === 'pointerup') abre(!abierta); };
  asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', fin);
  /* el toque se atiende al levantar el dedo: después de arrastrar, el navegador puede no dar el clic. Este es el del teclado */
  asa.onclick = e => { if (!e.detail && libre()) abre(!abierta); };
}
new ResizeObserver(() => { coloca(); coloVisor(); }).observe(taller);
new ResizeObserver(mueve).observe(caja);

return { prepara, revisa, pon, coloca, abre, raya, abreVisor, cierraVisor,
  cuadricula(n) { rayas = n; mueve(); coloVisor(); },
  espejo(si) { signo = si ? -1 : 1; vista.x *= -1; mira.x *= -1; mueve(); coloVisor(); },
  get visor() { return visor; }, get mirando() { return !panel.hidden; }, get entera() { const m = mayor(); return m.w > .99 && m.h > .99; }, get foto() { return foto; }, get abierta() { return abierta; },
  empieza(o) { abierta = o.abierta; if (o.parte >= MINIMA && o.parte <= MAXIMA) parte = o.parte; cambio = o.cambio; libre = o.libre; } };
})();
