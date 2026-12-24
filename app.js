/* Óleo: un lienzo, un pincel y una paleta. El motor está en pintura.js; deshacer y guardar, en cuadro.js. */
{
const $ = s => document.querySelector(s);
const { Pincel, PIG, mezcla, css, lim, mez } = Pintura;

const TUBOS = [
  ['blanco', 'Blanco'], ['amarillo', 'Amarillo limón'], ['ocre', 'Ocre'], ['bermellon', 'Bermellón'], ['laca', 'Carmín'],
  ['sombra', 'Tierra de sombra'], ['viridiana', 'Verde viridiana'], ['ultramar', 'Azul ultramar'], ['negro', 'Negro']];
const TELAS = {
  cruda: ['Cruda', { blanco: 12, ocre: .16, sombra: .05 }],
  gris: ['Gris', { blanco: 3, negro: .35, ocre: .3 }],
  ocre: ['Ocre', { ocre: 3, blanco: 2.4, sombra: .5 }],
  tierra: ['Tierra', { sombra: 5, ocre: 3, blanco: 1.2, bermellon: .4 }]};
const PUNTOS = 1.05e6;                          // tamaño del lienzo, en puntos
const FORMAS = { ajustado: ['A tu pantalla', 0], alto: ['Vertical', 3 / 4], ancho: ['Apaisado', 4 / 3], cuadrado: ['Cuadrado', 1] };

const pincel = new Pincel;
let lienzo, paleta, tela = 'cruda', luz = 218;

/* ---------- avisos ---------- */
let reloj = 0;
const di = (t, ms = 2600) => { const v = $('#voz'); clearTimeout(reloj); v.textContent = t; v.classList.add('si'); if (ms) reloj = setTimeout(() => v.classList.remove('si'), ms); };
const calla = () => { clearTimeout(reloj); $('#voz').classList.remove('si'); };

/* ---------- pincel ---------- */
const recuerda = (n, v) => { try { if (v === undefined) return localStorage.getItem('oleo.' + n); localStorage.setItem('oleo.' + n, v); } catch { return null; } };
const radio = () => mez(2, 46, ($('#ancho').value / 100) ** 1.6);   // en píxeles de pantalla
const mira = () => {
  const p = $('#pincel'), c = lim(pincel.carga, 0, 1), lleva = c > .03;
  p.style.setProperty('--q', c * 100 + '%');
  p.classList.toggle('lleva', lleva);
  p.firstChild.style.background = lleva ? css(pincel.color()) : '';
  p.setAttribute('aria-label', lleva ? `Pincel: queda un ${Math.round(c * 100)} % de pintura` : 'Pincel sin pintura');
};
const coge = n => { pincel.moja(PIG[n], 1.05); mira(); di(TUBOS.find(t => t[0] === n)[1], 1200); };

/* ---------- paleta ---------- */
const PW = 800, CELDA = PW / TUBOS.length, PR = CELDA * .37, PY = PR * 1.4;
const lado = matchMedia('(min-aspect-ratio:1/1)');
const altoPaleta = () => lado.matches ? 860 : 470;
const montones = () => TUBOS.forEach(([n], i) => paleta.S.monton((i + .5) * CELDA, PY, PR, PIG[n], i + 1));
const enMonton = (x, y) => { const i = lim(x / CELDA | 0, 0, TUBOS.length - 1); return y < PY + PR * 1.15 && Math.hypot(x - (i + .5) * CELDA, y - PY) < PR * 1.3 ? TUBOS[i][0] : null; };
/* un lienzo gráfico nuevo en el sitio del viejo: el tamaño de las texturas no se puede cambiar */
const estrena = id => { const v = $(id), n = v.cloneNode(false); n.removeAttribute('width'); n.removeAttribute('height'); v.replaceWith(n); return n; };
function hazPaleta() {
  const vieja = paleta, H = altoPaleta(), cv = estrena('#paleta');
  paleta = new Cuadro(cv, 'paleta', PW, H, { fondo: mezcla({ ocre: 5, sombra: 3, bermellon: .5, blanco: .7 }), trama: .12, brillo: .6 });
  const { sec } = paleta.S;                     // veta de la madera
  for (let y = 0; y < H; y++) for (let x = 0; x < PW; x++) {
    const v = Math.sqrt(.86 + .09 * Math.sin(y * .16 + 2.2 * Math.sin(x * .006 + y * .011) + .8 * Math.sin(x * .017)) + .05 * Math.sin(y * .9 + x * .01));
    for (let b = 0; b < 8; b++) sec[(y * PW + x) * 8 + b] *= v;
  }
  if (vieja) {                                  // al girar el aparato, las mezclas siguen en su sitio
    const n = PW * Math.min(H, vieja.S.H);
    paleta.S.h.set(vieja.S.h.subarray(0, n));
    paleta.S.k.set(vieja.S.k.subarray(0, n * 9));
    vieja.S.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  mano(paleta, cv, true);
  montones();
  $('#tubos').innerHTML = TUBOS.map(([n, t], i) => `<button data-n="${n}" aria-label="${t}" style="left:${(i + .5) * CELDA / PW * 100}%;top:${PY / H * 100}%;width:${PR * 2.3 / PW * 100}%"></button>`).join('');
}
$('#tubos').onclick = e => { const b = e.target.closest('button'); if (b) coge(b.dataset.n); };
/* dos mezclas empezadas, para que se vea que la madera sirve para mezclar */
function muestra() {
  const r = new Pincel, y = paleta.S.H * .52;
  /* zigzag de x0 a x1: varias pasadas de arriba abajo */
  const barre = (x0, x1, n, a = 34) => { r.baja(paleta.S, x0, y - a, .7, 20); for (let i = 1; i <= n * 8; i++) { const t = i / (n * 8); r.mueve(mez(x0, x1, t), y - a * Math.cos(t * n * Math.PI), .72); } r.sube(); };
  for (const [x, a, b] of [[60, 'amarillo', 'ultramar'], [330, 'blanco', 'bermellon']]) {
    r.moja(PIG[b], .9, 0); barre(x + 150, x + 105, 4, 26);
    r.moja(PIG[a], 1.25, 0); barre(x, x + 80, 6);
    r.moja(PIG[a], 1.25, 0); barre(x + 10, x + 125, 9); barre(x + 120, x + 70, 5);
  }
}

/* ---------- lienzo ---------- */
function hazLienzo(W, H, color) {
  const viejo = lienzo, cv = estrena('#lienzo');
  tela = TELAS[color] ? color : 'cruda';
  lienzo = new Cuadro(cv, 'lienzo', W, H, { fondo: mezcla(TELAS[tela][1]), trama: .5, brillo: .5 });
  viejo?.S.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  mano(lienzo, cv, false);
  encaja(); alumbra(); botones();
}
const hueco = () => { const s = $('#sitio'), p = parseFloat(getComputedStyle(s).paddingTop) || 0, m = lado.matches && innerWidth > 1000 ? 28 : 0; return [s.clientWidth - m * 2, s.clientHeight - p - m * 2]; };
const medidas = f => { const [w, h] = hueco(), r = FORMAS[f][1] || lim(w / h, .5, 2); return [Math.round(Math.sqrt(PUNTOS * r)), Math.round(Math.sqrt(PUNTOS / r))]; };
function encaja() {
  if (!lienzo) return;
  const [w, h] = hueco(), { W, H } = lienzo.S, e = Math.min(w / W, h / H), m = $('#marco').style;
  m.width = W * e + 'px'; m.height = H * e + 'px';
  const t = $('#tabla').style, ancho = $('#mesa').clientWidth, tope = innerHeight * (lado.matches ? 1 : .42) - (lado.matches ? 58 : 0), P = paleta.S;
  const a = Math.min(ancho, tope * PW / P.H);
  t.width = a + 'px'; t.height = a * P.H / PW + 'px';
  lienzo.S.mide(); P.mide();
}
const alumbra = () => { const a = luz * Math.PI / 180; for (const c of [lienzo, paleta]) if (c) { c.S.luz = [Math.cos(a) * .88, Math.sin(a) * .88, .44]; c.S.rever = true; } };
const botones = () => { $('#deshacer').disabled = !lienzo.historia.length; };

/* ---------- la mano: dedo, ratón, lápiz o teclado ---------- */
let conLapiz = 0;                               // mientras se usa el lápiz, la palma no pinta
function mano(cuadro, cv, pal) {
  const S = cuadro.S;
  let id = null, tipo = '', v = 0, ux, uy, ut, k = null, tecla = false;
  const xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.W, (e.clientY - r.top) / r.height * S.H]; };
  const escala = () => S.W / cv.clientWidth;
  const presion = e => e.pointerType === 'pen' && e.pressure ? lim(e.pressure * 1.25, .1, 1) : 0;
  const abre = (x, y, p) => {
    cierraCajon();
    const m = pal && enMonton(x, y);
    if (m) coge(m);
    else if (!pal) { if (pincel.carga < .04) di('El pincel va seco: arrastra, pero no pinta. Coge color.'); else calla(); cuadro.empieza(); }
    pincel.baja(S, x, y, p, radio() * escala());
    v = p; ux = x; uy = y; ut = performance.now();
  };
  const sigue = (x, y, e) => {
    const t = e.timeStamp || performance.now(), d = Math.hypot(x - ux, y - uy) / escala();
    if (d < .4) return;
    /* sin lápiz, la velocidad hace de presión: deprisa, el pincel apoya menos */
    v = mez(v, presion(e) || lim(.82 - d / Math.max(1, t - ut) * .13, .4, .82), .25);
    ux = x; uy = y; ut = t;
    pincel.mueve(x, y, v);
  };
  const cierra = () => {
    pincel.sube(); id = null; tecla = false; mira();
    if (pal) montones(); else { cuadro.acaba(); botones(); }
    guardaLuego();
  };
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') { conLapiz = performance.now(); if (id != null && tipo === 'touch') { cierra(); if (!pal) { cuadro.deshace(); botones(); } } }
    else if (e.pointerType === 'touch' && !pal && conLapiz && performance.now() - conLapiz < 4000) return;
    if (e.button || id != null) return;
    if (tecla) cierra();
    id = e.pointerId; tipo = e.pointerType;
    try { cv.setPointerCapture(id); } catch {}
    abre(...xy(e), presion(e) || .62);
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') conLapiz = performance.now();
    if (!pal && e.pointerType !== 'touch') punta(...xy(e));
    if (e.pointerId !== id) return;
    const l = e.getCoalescedEvents?.() || [];
    for (const x of l.length ? l : [e]) sigue(...xy(x), x);
    mira();
  });
  const fin = e => { if (e.pointerId === id) cierra(); };
  cv.addEventListener('pointerup', fin);
  cv.addEventListener('pointercancel', fin);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  if (pal) return;
  cv.addEventListener('pointerleave', () => punta());
  cv.addEventListener('keydown', e => {
    const D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!D && e.key !== ' ') return;
    e.preventDefault(); if (id != null) return;
    k = k || [S.W / 2, S.H / 2];
    if (e.key === ' ') { if (e.repeat) return; if (tecla) cierra(); else { abre(...k, .65); tecla = true; } }
    else { const g = e.shiftKey ? 30 : 11; k = [lim(k[0] + D[0] * g, 0, S.W), lim(k[1] + D[1] * g, 0, S.H)]; if (tecla) pincel.mueve(...k, .65); }
    punta(...k);
  });
  cv.addEventListener('blur', () => { if (tecla) cierra(); punta(); });
}
/* el contorno del pincel sobre el lienzo; sin sitio, se esconde */
function punta(x, y) {
  const q = $('#punta').style;
  if (x === undefined) { q.opacity = 0; return; }
  q.left = x / lienzo.S.W * 100 + '%'; q.top = y / lienzo.S.H * 100 + '%'; q.width = q.height = radio() * 2 + 'px'; q.opacity = 1;
}

/* ---------- guardar en el aparato ---------- */
let pend = 0;
const guardaYa = () => { clearTimeout(pend); pend = 0; lienzo?.guarda(); paleta?.guarda(); };
const guardaLuego = () => { clearTimeout(pend); pend = setTimeout(guardaYa, 700); };
const apunta = () => Cuadro.datos.pon('lienzo', { W: lienzo.S.W, H: lienzo.S.H, tela });
addEventListener('pagehide', guardaYa);
document.addEventListener('visibilitychange', () => { if (document.hidden) guardaYa(); });

/* ---------- mandos ---------- */
$('#ancho').value = recuerda('ancho') ?? 42;
let tp = 0;
$('#ancho').oninput = () => { recuerda('ancho', $('#ancho').value); punta(lienzo.S.W / 2, lienzo.S.H / 2); clearTimeout(tp); tp = setTimeout(punta, 700); };
$('#trapo').onclick = () => { pincel.trapo(); mira(); di('Pincel limpio. Pásalo por la pintura fresca para fundirla.'); };
const deshace = () => { if (lienzo.abierto) return; if (lienzo.deshace()) guardaLuego(); botones(); };
$('#deshacer').onclick = deshace;

const cierraCajon = () => { $('#cajon').classList.remove('si'); $('#mas').setAttribute('aria-expanded', false); };
$('#mas').onclick = () => $('#mas').setAttribute('aria-expanded', $('#cajon').classList.toggle('si'));
const acto = (id, f) => { $(id).onclick = () => { cierraCajon(); f(); botones(); guardaLuego(); }; };
acto('#secar', () => { lienzo.seca(); di('Seco. Lo que pintes ahora queda encima.'); });
acto('#raspar', () => { lienzo.raspa(); di('Raspado. Encima se pinta muy bien.'); });
acto('#madera', () => { paleta.S.antes(0, 0, PW, paleta.S.H); paleta.S.limpia(); montones(); });
$('#luz').oninput = e => { luz = +e.target.value; recuerda('luz', luz); alumbra(); };

/* la imagen sale al doble de tamaño, con su relieve y su luz */
$('#guardar').onclick = async () => {
  cierraCajon();
  const S = lienzo.S, cv = S.cv, d = new Date, nombre = `oleo-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.png`;
  if (S.gl) { cv.width = S.W * 2; cv.height = S.H * 2; S.rever = true; }
  S.pinta();
  const b = await new Promise(f => { cv.toBlob(f, 'image/png'); S.mide(); S.pinta(); });
  if (!b) { di('No se ha podido crear la imagen.'); return; }
  if (window.claude?.use) {                     // dentro de claude.ai la descarga la hace la página que lo contiene
    try { const bajar = await Promise.race([window.claude.use('downloads'), new Promise(f => setTimeout(f, 8000, null))]); if (!bajar) throw 0; await bajar.save({ filename: nombre, data: b }); di('Imagen guardada.'); }
    catch { di('Aquí no se ha podido guardar la imagen.'); }
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: nombre });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};

/* lienzo nuevo */
$('#formas').insertAdjacentHTML('beforeend', Object.entries(FORMAS).map(([n, [t, r]], i) => `<label><input type="radio" name="forma" value="${n}"${i ? '' : ' checked'}><i data-r="${r}"></i>${t}</label>`).join(''));
$('#fondos').insertAdjacentHTML('beforeend', Object.entries(TELAS).map(([n, [t, q]]) => `<label><input type="radio" name="tela" value="${n}"><i style="background:${css(mezcla(q))}"></i>${t}</label>`).join(''));
$('#nuevo').onclick = () => {
  cierraCajon();
  const [w, h] = hueco();
  for (const i of document.querySelectorAll('#formas i')) { const r = +i.dataset.r || lim(w / h, .5, 2), a = r > 1 ? 40 / r : 40; i.style.height = a + 'px'; i.style.width = a * r + 'px'; }
  $(`#fondos [value=${tela}]`).checked = true;
  $('#otro').returnValue = 'no';
  $('#otro').showModal();
};
$('#otro').onclose = async () => {
  if ($('#otro').returnValue !== 'si') return;
  const v = n => $(`#otro [name=${n}]:checked`).value;
  await lienzo.olvida();
  hazLienzo(...medidas(v('forma')), v('tela'));
  apunta();
};

/* atajos: 1 a 9 colores, + y − grosor, T trapo, Ctrl+Z deshacer */
addEventListener('keydown', e => {
  if ($('#otro').open) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); deshace(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (TUBOS[e.key - 1]) coge(TUBOS[e.key - 1][0]);
  else if (e.key === '+' || e.key === '-') { $('#ancho').value = +$('#ancho').value + (e.key === '+' ? 6 : -6); $('#ancho').oninput(); }
  else if (e.key === 't') $('#trapo').click();
  else if (e.key === 'Escape') cierraCajon();
});

/* ---------- en marcha ---------- */
(async () => {
  luz = +(recuerda('luz') ?? 218); $('#luz').value = luz;
  $('#volver').hidden = !/github\.io$|^localhost$|^127\./.test(location.hostname);
  hazPaleta();
  /* el hueco del lienzo depende de lo que ocupe la paleta */
  const t = $('#tabla').style, P = paleta.S; t.width = Math.min($('#mesa').clientWidth, innerHeight * .42 * PW / P.H) + 'px'; t.height = parseFloat(t.width) * P.H / PW + 'px';
  const d = await Cuadro.datos.lee('lienzo');
  if (d?.W) { hazLienzo(d.W, d.H, d.tela); await Promise.all([lienzo.recupera(), paleta.recupera()]); montones(); }
  else { hazLienzo(...medidas('ajustado'), 'cruda'); muestra(); montones(); apunta(); }
  pincel.moja(PIG.ultramar, 1.05); mira();
  const ro = new ResizeObserver(encaja); ro.observe($('#sitio')); ro.observe($('#mesa'));
  lado.addEventListener('change', () => { hazPaleta(); encaja(); alumbra(); });
  if (!d?.W) di('Toca un montón para coger color. Mézclalo en la madera y pinta.', 9000);
  (function bucle() { requestAnimationFrame(bucle); lienzo.S.pinta(); paleta.S.pinta(); })();
  window.prueba = { get lienzo() { return lienzo; }, get paleta() { return paleta; }, pincel, guardaYa };
})();
}
