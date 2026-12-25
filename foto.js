/* Foto: la foto de referencia, al lado del lienzo. No se pinta encima ni entra en el cuadro.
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
const taller = $('#taller'), caja = $('#foto'), img = $('#foto img'), asa = $('#asa');
let foto = null, abierta = true, parte = .4, lienzo = [1, 1], vista = { z: 1, x: 0, y: 0 };
let cambio = () => {}, libre = () => true;      // cambio: han tocado el asa; libre: ¿se puede mover ahora?

/* al lado o encima: lo que deje más grandes la foto y el cuadro */
function coloca(W, H) {
  if (W) lienzo = [W, H];
  const ve = !!foto && abierta;
  asa.hidden = !foto; caja.hidden = !ve;
  taller.classList.toggle('cerrada', !ve);
  asa.setAttribute('aria-expanded', ve); asa.setAttribute('aria-label', ve ? 'Esconder la foto' : 'Ver la foto');
  if (!ve) { taller.classList.remove('encima'); return; }
  const w = taller.clientWidth, h = taller.clientHeight;
  const cabe = (a, b) => [lienzo, [foto.W, foto.H]].reduce((t, [x, y]) => t * Math.min(a / x, b / y), 1);
  taller.classList.toggle('encima', cabe(w, h / 2) > cabe(w / 2, h));
  caja.style.flexBasis = parte * 100 + '%';
  mueve();
}
function mueve() {
  if (!foto) return;
  const w = caja.clientWidth, h = caja.clientHeight, e = Math.min(w / foto.W, h / foto.H), a = foto.W * e, b = foto.H * e;
  if (vista.z < 1.04) vista = { z: 1, x: 0, y: 0 };
  const { z } = vista, tx = Math.max(0, (a * z - w) / 2), ty = Math.max(0, (b * z - h) / 2);   // x, y: cuánto se aparta del centro, en anchos y altos de foto
  vista.x = lim(vista.x, -tx / a, tx / a); vista.y = lim(vista.y, -ty / b, ty / b);
  Object.assign(img.style, { width: a + 'px', height: b + 'px', transform: `translate(-50%,-50%) translate(${vista.x * a}px,${vista.y * b}px) scale(${z})` });
}
function pon(f) {
  if (img.src) URL.revokeObjectURL(img.src);
  foto = f; vista = { z: 1, x: 0, y: 0 };
  if (f) img.src = URL.createObjectURL(new Blob([f.datos], { type: 'image/jpeg' })); else img.removeAttribute('src');
  coloca();
}
const abre = si => { abierta = si; coloca(); cambio(abierta, parte); };

/* ---- zoom de la foto: dos dedos o la rueda; con uno se mueve ---- */
{
  const dedos = new Map;
  let g = null;
  const lee = () => { const l = [...dedos.values()], r = caja.getBoundingClientRect(), n = l.length; return { x: l.reduce((t, p) => t + p[0], 0) / n - r.left - r.width / 2, y: l.reduce((t, p) => t + p[1], 0) / n - r.top - r.height / 2, d: n > 1 ? Math.max(20, Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1])) : 0 }; };
  const empieza = () => { g = dedos.size ? { p: lee(), v: { ...vista } } : null; };
  /* acerca hasta z: lo que estaba en o pasa a estar en p */
  const acerca = (v, z, o, p) => { const a = img.offsetWidth, b = img.offsetHeight, k = (z = lim(z, 1, ZMAX)) / v.z; vista = { z, x: (p.x - (o.x - v.x * a) * k) / a, y: (p.y - (o.y - v.y * b) * k) / b }; mueve(); };
  caja.addEventListener('pointerdown', e => { if (e.button || dedos.size > 1) return; try { caja.setPointerCapture(e.pointerId); } catch {} dedos.set(e.pointerId, [e.clientX, e.clientY]); empieza(); });
  caja.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); const p = lee(); acerca(g.v, g.p.d ? g.v.z * p.d / g.p.d : g.v.z, g.p, p); });
  for (const t of ['pointerup', 'pointercancel']) caja.addEventListener(t, e => { if (dedos.delete(e.pointerId)) empieza(); });
  caja.addEventListener('wheel', e => { e.preventDefault(); const r = caja.getBoundingClientRect(), p = { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; acerca(vista, vista.z * Math.exp(-lim(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? .01 : .002)), p, p); }, { passive: false });
  caja.addEventListener('contextmenu', e => e.preventDefault());
}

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
new ResizeObserver(() => coloca()).observe(taller);
new ResizeObserver(mueve).observe(caja);

return { prepara, revisa, pon, coloca, abre, get foto() { return foto; }, get abierta() { return abierta; },
  empieza(o) { abierta = o.abierta; if (o.parte >= MINIMA && o.parte <= MAXIMA) parte = o.parte; cambio = o.cambio; libre = o.libre; } };
})();
