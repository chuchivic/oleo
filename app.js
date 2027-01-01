/* Óleo: un lienzo, un pincel y una paleta. El motor está en pintura.js; deshacer y guardar, en cuadro.js. */
{
const $ = s => document.querySelector(s);
const { Pincel, Hoja, Trapo, PIG, mezcla, css, lim, mez } = Pintura;

const NOMBRES = {
  blanco: 'Blanco de titanio', cadmio: 'Amarillo de cadmio medio', quinacridona: 'Rosa quinacridona', granza: 'Laca de granza oscura', cobalto: 'Azul cobalto', amarillo: 'Amarillo limón', ocre: 'Ocre', bermellon: 'Bermellón', laca: 'Carmín',
  sombra: 'Tierra de sombra', viridiana: 'Verde viridiana', ultramar: 'Azul ultramar', negro: 'Negro'};
/* los tubos que hay, en el orden en que se ponen en el cristal. Para añadir uno: aquí, en NOMBRES, y en ESPECTRO y CUBRE, en pintura.js */
const TUBOS = ['blanco', 'amarillo', 'cadmio', 'ocre', 'bermellon', 'quinacridona', 'laca', 'granza', 'sombra', 'ultramar', 'cobalto', 'viridiana', 'negro'];
const CABEN = 10;                               // con más, los montones no se aciertan con el lápiz
/* paletas de color. mezclas: las dos que salen empezadas. guarda: con qué nombre se guardan en el aparato */
const PALETAS = {
  impresionista: { nombre: 'Impresionista', guarda: 'paleta-impresionista', tubos: ['blanco', 'cadmio', 'quinacridona', 'granza', 'ultramar', 'cobalto', 'viridiana'], mezclas: [['cadmio', 'quinacridona'], ['blanco', 'cobalto']] },
  basica: { nombre: 'Básica', guarda: 'paleta', tubos: ['blanco', 'amarillo', 'ocre', 'bermellon', 'laca', 'sombra', 'viridiana', 'ultramar', 'negro'], mezclas: [['amarillo', 'ultramar'], ['blanco', 'bermellon']] },
  zorn: { nombre: 'Zorn', guarda: 'paleta-zorn', tubos: ['blanco', 'ocre', 'bermellon', 'negro'], mezclas: [['ocre', 'negro'], ['blanco', 'bermellon']] }};
/* tablas donde se mezcla. Con poco brillo y relieve suave, para juzgar el color. trama: cuánto agarra; tinte(x, y, alto): luz de cada punto */
const TABLAS = {
  madera: { nombre: 'Madera', color: { ocre: 5, sombra: 3, bermellon: .5, blanco: .7 }, trama: .12, brillo: .1, cuerpo: .6,
    tinte: (x, y) => .86 + .09 * Math.sin(y * .16 + 2.2 * Math.sin(x * .006 + y * .011) + .8 * Math.sin(x * .017)) + .05 * Math.sin(y * .9 + x * .01) },
  /* cristal sobre un cartón gris cálido, como el de Richard Schmid */
  cristal: { nombre: 'Cristal', color: { blanco: 5, negro: .42, ocre: .75, sombra: .3 }, trama: 0, brillo: .1, cuerpo: .6,
    tinte: (x, y, H) => { const b = Math.min(x, PW - 1 - x, y, H - 1 - y); return b < 3 ? 1.35 : b < 9 ? .62 + b * .035 : 1 + .035 * Math.sin((x + y * .7) * .006 + 1) + .03 * Math.max(0, Math.sin((x + y * .7) * .0035 + .4)) ** 12; } }};
const TELAS = {
  cruda: ['Cruda', { blanco: 12, ocre: .16, sombra: .05 }],
  gris: ['Gris', { blanco: 3, negro: .35, ocre: .3 }],
  ocre: ['Ocre', { ocre: 3, blanco: 2.4, sombra: .5 }],
  tierra: ['Tierra', { sombra: 5, ocre: 3, blanco: 1.2, bermellon: .4 }]};
const PUNTOS = Math.min(screen.width, screen.height) >= 700 ? 1.6e6 : 1.05e6;   // tamaño del lienzo, en puntos
const FORMAS = { ajustado: ['A tu pantalla', 0], alto: ['Vertical', 3 / 4], ancho: ['Apaisado', 4 / 3], cuadrado: ['Cuadrado', 1] };

/* la espátula, las cuñas y el trapo son uno de cada; los que no tienen u son las formas que puede tener un pincel del manojo. ancho: cuánto más ancho que el pincel */
const UTILES = {
  pincel: { nombre: 'Lengua de gato', ancho: 1 },
  plano: { nombre: 'Plano', ancho: 1.15 },
  redondo: { nombre: 'Redondo', ancho: .8 },
  abanico: { nombre: 'Abanico', ancho: 1.7 },
  espatula: { nombre: 'Espátula', ancho: 1.5, u: new Hoja('espatula') },
  lisa: { nombre: 'Cuña lisa', ancho: 2.4, u: new Hoja('lisa') },
  peine: { nombre: 'Cuña de peine', ancho: 2.4, u: new Hoja('peine') },
  mellada: { nombre: 'Cuña mellada', ancho: 2.4, u: new Hoja('mellada') },
  trapo: { nombre: 'Trapo', ancho: 1.5, u: new Trapo }};
/* el manojo: cinco pinceles, cada uno con su forma, su grosor y su pintura. cual: el que tienes, o el último que tuviste */
const pincelDe = (forma, ancho) => ({ forma, ancho, u: new Pincel(forma) });
const MANOJO = [['pincel', 42], ['plano', 55], ['plano', 55], ['redondo', 28], ['abanico', 48]], manojo = MANOJO.map(q => pincelDe(...q));
let cual = 0, util = manojo[0].forma, pincel = manojo[0].u;
const esHoja = () => pincel instanceof Hoja, esTrapo = () => pincel instanceof Trapo, esPincel = () => !esHoja() && !esTrapo();
let lienzo, paleta, tela = 'cruda', luz = 218, tabla = 'cristal';
/* colores: una de PALETAS, o MIA, los tubos elegidos para este cuadro (mios). duenyo: de qué cuadro son */
const MIA = 'mia';
let colores = 'impresionista', mios = [], duenyo = '';

/* ---------- avisos ---------- */
let reloj = 0;
const di = (t, ms = 2600) => { const v = $('#voz'); clearTimeout(reloj); v.textContent = t; v.classList.add('si'); if (ms) reloj = setTimeout(() => v.classList.remove('si'), ms); };
let leyendo = 0;                                // hasta cuándo no se calla un aviso, aunque se pinte
const calla = () => { if (performance.now() < leyendo) return; clearTimeout(reloj); $('#voz').classList.remove('si'); };
/* lo que confunde de un mando, la primera vez que se usa. Devuelve si lo ha dicho */
const UNA_VEZ = {
  forma: 'Este pincel ha cambiado de forma. Conserva su color.',
  trapo: 'El trapo frota el lienzo y saca luces. Para limpiar el pincel, usa «Enjuagar».',
  enjuagar: 'Limpio solo este pincel. Los demás siguen como estaban.',
  trementina: 'Has mojado el pincel. Otro toque, o quedarte encima, lo moja más. Sin color, levanta la pintura fresca.',
  mirar: 'Solo cambia cómo lo ves. El cuadro sigue igual.' };
const unaVez = n => {
  if (trazo || recuerda('visto-' + n)) return false;
  recuerda('visto-' + n, 1); di(UNA_VEZ[n], 6000); leyendo = performance.now() + 3000;
  return true;
};

/* ---------- pincel ---------- */
const recuerda = (n, v) => { try { if (v === undefined) return localStorage.getItem('oleo.' + n); localStorage.setItem('oleo.' + n, v); } catch { return null; } };
const radio = () => mez(2, 46, ($('#ancho').value / 100) ** 1.6) * UTILES[util].ancho;   // en píxeles de pantalla
const mira = () => {
  const p = $('#pincel'), c = lim(pincel.carga, 0, 1), lleva = c > .03;
  p.style.setProperty('--q', c * 100 + '%');
  p.style.setProperty('--m', c * (pincel.pasta - 1) / 3 * 100 + '%');
  p.classList.toggle('lleva', lleva);
  p.firstChild.style.background = lleva ? css(pincel.color()) : '';
  if (esPincel()) tine(cual, lleva && p.firstChild.style.background);
  else { const b = $(`#hojas [data-n=${util}]`).style; b.setProperty('--v', lleva ? 1 : 0); if (lleva) b.setProperty('--c', p.firstChild.style.background); }
  $('#trementina').style.setProperty('--w', (esPincel() ? pincel.agua : 0) * 100 + '%');
  $('#trementina').setAttribute('aria-label', `Mojar en trementina${esPincel() && pincel.agua ? `: el pincel lleva un ${Math.round(pincel.agua * 100)} %` : ''}`);
  p.setAttribute('aria-label', esTrapo() ? 'Trapo' : lleva ? `${UTILES[util].nombre}: queda un ${Math.round(c * 100)} % de pintura` : `${UTILES[util].nombre} sin pintura`);
};
/* el manojo, dibujado: la cabeza de cada pincel con su forma, su grosor y su color */
const CABEZAS = {
  pincel: ['M13 25V13a7 8.5 0 0 1 14 0V25z', 6], plano: ['M12 25V7H28V25z', 7],
  redondo: ['M16 25C12.5 17 17 10 20 4C23 10 27.5 17 24 25z', 4], abanico: ['M17 25 6 12Q20 1 34 12L23 25z', 3] };
$('#manojo').innerHTML = manojo.map((_, i) => `<button data-i="${i}"><svg viewBox="0 0 40 76" aria-hidden="true"><path class="mango" d="M17.8 28h4.4l1 50h-6.4z"/><g><path class="cabeza"/><path class="virola"/></g></svg></button>`).join('');
const tine = (i, c) => { const b = $('#manojo').children[i], w = manojo[i].u.agua, n = `Pincel ${i + 1}: ${UTILES[manojo[i].forma].nombre}, ${c ? 'con pintura' : 'sin pintura'}${w ? ' y trementina' : ''}`; b.classList.toggle('mojado', w > 0); b.classList.toggle('vacio', !c); b.style.setProperty('--c', c || '#0000'); if (b.title !== n) { b.title = n; b.setAttribute('aria-label', n); } };
const dibuja = i => {
  const { forma, ancho, u } = manojo[i], b = $('#manojo').children[i], [d, r] = CABEZAS[forma], e = .6 + .5 * ancho / 100;
  b.querySelector('.cabeza').setAttribute('d', d); b.querySelector('.virola').setAttribute('d', `M${20 - r} 25h${r * 2}v6h${-r * 2}z`);
  b.querySelector('g').setAttribute('transform', `translate(${20 - 20 * e} ${31 - 31 * e}) scale(${e})`);
  tine(i, u.carga > .03 && css(u.color()));
};
/* un toque coge lo normal. Otro toque en el mismo montón, o quedarse quieto encima, coge más */
let ultimo = null, creciendo = 0;
const carga = (n, pasta) => { pincel.pasta = lim(pasta, 1, 4); pincel.moja(PIG[n], 1.05); mira(); di(NOMBRES[n] + (pasta < 1.5 ? '' : pasta < 2.5 ? ', más pasta' : pasta < 3.8 ? ', mucha pasta' : ', a tope de pasta'), 1200); Guia.coge(n); guardaLuego(); };
const coge = n => { if (esTrapo()) { di('El trapo no coge color. Cambia a un pincel.'); return; } if (ultimo !== n && esPincel()) pincel.agua *= .88; carga(n, ultimo === n ? pincel.pasta + 1 : 1); ultimo = n; };
const paraDeCrecer = () => { clearInterval(creciendo); creciendo = 0; };
const crece = n => { paraDeCrecer(); const t = performance.now(); creciendo = setInterval(() => { if (performance.now() - t < 350) return; carga(n, pincel.pasta + .12); if (pincel.pasta >= 4) paraDeCrecer(); }, 60); };
/* el tirador del grosor es el círculo: crece con el grosor, y enseña el color y lo que queda */
const abulta = () => $('#grosor').style.setProperty('--g', $('#ancho').value);
/* las tres cuñas comparten botón, que enseña la última que se usó */
const CUNYAS = ['lisa', 'peine', 'mellada'], esCunya = n => CUNYAS.includes(n);
const ponCunya = n => { const b = $('#cunya'), d = $(`#cunyas [data-n=${n}]`); b.dataset.n = n; b.innerHTML = d.innerHTML; b.title = d.title; b.setAttribute('aria-label', d.title); recuerda('cunya', n); };
/* elegir una forma se la cambia al pincel del manojo que tienes, que sigue con su pintura. A mitad de una pincelada no se cambia nada */
const elige = n => {
  if (pincel.S) return false;
  const q = manojo[cual];
  if (!UTILES[n].u && q.forma !== n) { const u = new Pincel(n); u.vuelve(q.u.estado()); q.forma = n; q.u = u; dibuja(cual); }
  util = n; pincel = UTILES[n].u || q.u; ultimo = null;
  $('#ancho').value = esPincel() ? q.ancho : recuerda('ancho') ?? 42; abulta();
  if (esCunya(n)) ponCunya(n);
  [...$('#manojo').children].forEach((b, i) => { b.setAttribute('aria-pressed', esPincel() && i === cual); b.classList.toggle('ultimo', i === cual); });
  for (const b of document.querySelectorAll('#hojas [data-n],.globo [data-n]')) b.setAttribute('aria-pressed', b.dataset.n === n);
  $('#pincel').classList.toggle('hoja', esHoja()); $('#pincel').dataset.n = n; $('#trementina').disabled = !esPincel(); $('#trapo').disabled = esTrapo(); mira(); Guia.revisa(); guardaLuego();
  return true;
};
/* toma otro pincel del manojo */
const toma = i => { if (pincel.S) return; cual = i; elige(manojo[i].forma); di(`${UTILES[util].nombre}${pincel.carga > .03 ? '' : ', sin pintura'}.`, 1200); };
/* el manojo se guarda en el aparato. Hasta que no se ha leído el de la última vez, no se guarda, para no pisarlo */
let leido = false;
const guardaManojo = () => { if (leido && !ensayo) return Cuadro.datos.pon('manojo', { cual, pinceles: manojo.map(({ forma, ancho, u }) => ({ forma, ancho, estado: u.estado() })) }); };
async function traeManojo() {                   // devuelve si ya había uno
  const g = await Cuadro.datos.lee('manojo'), vale = (a, b) => a instanceof Float32Array && a.length === b.length && a.every(Number.isFinite);
  if (g?.pinceles) manojo.forEach((q, i) => {
    const { forma, ancho, estado: e } = g.pinceles[i] || {};
    if (!CABEZAS[forma] || !(ancho >= 0 && ancho <= 100)) return;
    const u = new Pincel(forma);
    if (e && vale(e[0], u.L) && vale(e[1], u.q) && e[2] >= 1 && e[2] <= 4) u.vuelve(e.slice(0, 3));   // la trementina se ha evaporado
    Object.assign(q, { forma, ancho, u });
  });
  else { manojo[0].ancho = +(recuerda('ancho') ?? 42); manojo[0].u.moja(PIG[tubos().at(-2) || tubos()[0]], 1.05); }   // la primera vez: el grosor que ya usabas y un color, para empezar
  cual = manojo[g?.cual] ? g.cual : 0; pincel = manojo[cual].u;
  manojo.forEach((_, i) => dibuja(i)); leido = true; elige(manojo[cual].forma);
  return !!g;
}

/* ---------- paleta ---------- */
const PW = 800, LOSA = 64;
const lado = matchMedia('(min-aspect-ratio:1/1)');
const tubos = () => colores === MIA ? mios : PALETAS[colores].tubos;
/* con qué nombre se guardan las mezclas: las paletas fijas las comparten todos los cuadros; con tubos elegidos, cada cuadro tiene las suyas */
const cristalDe = id => 'paleta-' + id;
const nombrePaleta = () => ensayo ? ENSAYO : colores === MIA ? cristalDe(duenyo) : PALETAS[colores].guarda;
/* los colores que recuerda un cuadro. Los de antes no recuerdan ninguno: siguen con la última paleta fija que se eligió */
function coloresDe(f) {
  const c = recuerda('color'), hay = n => typeof n === 'string' && Object.hasOwn(PALETAS, n);
  mios = Array.isArray(f?.tubos) ? [...new Set(f.tubos)].filter(n => TUBOS.includes(n)).slice(0, CABEN) : [];
  duenyo = f?.id || '';
  colores = f?.paleta === MIA && mios.length ? MIA : hay(f?.paleta) ? f.paleta : hay(c) ? c : 'impresionista';
}
const sitioDe = i => { const c = PW / tubos().length, r = Math.min(c * .37, 46); return [(i + .5) * c, r * 1.4, r]; };
const montones = () => tubos().forEach((n, i) => paleta.S.monton(...sitioDe(i), PIG[n], i + 1));
const enMonton = (x, y) => tubos().find((n, i) => { const [a, b, r] = sitioDe(i); return y < b + r * 1.15 && Math.hypot(x - a, y - b) < r * 1.3; });
/* sitio que puede ocupar la paleta, en píxeles: a un lado llena la columna; debajo, un tercio de la pantalla */
const huecoPaleta = () => { const w = $('#mesa').clientWidth, h = innerHeight; return lado.matches ? [w, h - $('#barra').offsetHeight] : [w, h * .42]; };
/* agrandada, la paleta es la misma y se ve más de cerca: no se rehace, así que las mezclas no se tocan. Lo que no cabe a lo alto se ve con la flecha */
const grande = () => lado.matches && $('main').classList.contains('grande');
const anchoColumna = () => lim(innerWidth * .34, 330, 440);
/* alto en losas enteras: así, al girar, lo que no cabe sigue guardado */
const altoPaleta = () => { const [w, h] = huecoPaleta(), n = lado.matches ? lim(h / anchoColumna() * PW, 640, 1216) : lim((innerHeight * .3 - (innerWidth < 700 ? 25 : 1)) / w * PW, 384, 512); return Math.floor(n / LOSA + (lado.matches ? 0 : .5)) * LOSA; };
/* un lienzo gráfico nuevo en el sitio del viejo: el tamaño de las texturas no se puede cambiar */
const estrena = id => { const v = $(id), n = v.cloneNode(false); n.removeAttribute('width'); n.removeAttribute('height'); v.replaceWith(n); return n; };
function ponTabla(n) {
  tabla = TABLAS[n] ? n : 'cristal';
  const { S } = paleta, { color, trama, brillo, cuerpo, tinte } = TABLAS[tabla], q = mezcla(color), H = S.H;
  const base = Array.from({ length: 8 }, (_, b) => { const k = q[b] / q[8]; return Math.sqrt(1 + k - Math.sqrt(k * k + 2 * k)) * 255; });
  for (let y = 0; y < H; y++) for (let x = 0; x < PW; x++) { const v = Math.sqrt(tinte(x, y, H)); for (let b = 0; b < 8; b++) S.sec[(y * PW + x) * 8 + b] = Math.min(255, base[b] * v); }
  S.trama = trama; S.brillo = brillo; S.cuerpo = cuerpo; S.sucio(0, 0, PW, H);
}
const ponTubos = () => { $('#tubos').innerHTML = tubos().map((n, i) => { const [x, y, r] = sitioDe(i); return `<button data-n="${n}" aria-label="${NOMBRES[n]}" style="left:${x / PW * 100}%;top:${y / paleta.S.H * 100}%;width:${r * 2.3 / PW * 100}%"></button>`; }).join(''); };
/* lleva: las mezclas que hay a la vista pasan a la paleta nueva. de: las trae de otra guardada */
let haciendo = null;
const hazPaleta = o => haciendo = rehazPaleta(o);
async function rehazPaleta({ lleva = false, de } = {}) {
  const vieja = paleta, H = altoPaleta(), cv = estrena('#paleta'), guarda = nombrePaleta(), mia = paleta = new Cuadro(cv, guarda, PW, H, { fondo: PIG.blanco, mezclas: true });
  if (ensayo) mia.guarda = async () => true;   // las mezclas de prueba no se guardan
  ponTabla(tabla);
  if (vieja && (lleva || vieja.nombre === guarda)) {   // otro tamaño, u otro nombre: las mezclas siguen en su sitio
    const n = PW * Math.min(H, vieja.S.H);
    mia.S.h.set(vieja.S.h.subarray(0, n));
    mia.S.k.set(vieja.S.k.subarray(0, n * 9));
  }
  mano(mia, cv, true); limpiable();
  montones();
  ponTubos();
  encaja(); alumbra();
  if (vieja) { const g = vieja.guarda(); vieja.S.gl?.getExtension('WEBGL_lose_context')?.loseContext(); await g; }
  if (lleva) { mia.antes(0, 0, PW - 1, H - 1); guardaLuego(); }   // todo por guardar, con su nombre nuevo
  const habia = lleva || await mia.recupera(de), marca = 'vista-' + guarda;
  if (paleta !== mia) return;
  if (de) guardaLuego();
  if (!habia && colores !== MIA && !await Cuadro.datos.lee(marca) && !mia.S.h.some((v, i) => v && i > PW * 160)) muestra();
  if (!ensayo && colores !== MIA) Cuadro.datos.pon(marca, true);
  montones(); Guia.revisa();
}
/* saca un tubo al cristal o lo guarda. Las mezclas no se tocan: solo se quitan los montones viejos y se ponen los nuevos */
function sacaTubo(n, si) {
  const { S } = paleta, orden = t => TUBOS.indexOf(t);
  tubos().forEach((_, i) => { const [x, y, r] = sitioDe(i), a = r * 1.2; paleta.antes(x - a, y - a, x + a, y + a); S.reserva((u, v) => Math.hypot(u - x, v - y) < a, Math.max(0, x - a), Math.max(0, y - a), Math.min(PW, x + a), y + a, 0); });
  if (si) { const i = mios.findIndex(t => orden(t) > orden(n)); mios.splice(i < 0 ? mios.length : i, 0, n); }   // los demás no cambian de orden
  else mios = mios.filter(t => t !== n);
  ultimo = null; limpiable(); montones(); ponTubos();
}
$('#tubos').onclick = e => { const b = e.target.closest('button'); if (b) coge(b.dataset.n); };
/* dos mezclas empezadas, para que se vea que la tabla sirve para mezclar */
function muestra() {
  const r = new Pincel, y = Math.min(paleta.S.H * .52, 330);
  /* zigzag de x0 a x1: varias pasadas de arriba abajo */
  const barre = (x0, x1, n, a = 34) => { r.baja(paleta.S, x0, y - a, .7, 20); for (let i = 1; i <= n * 8; i++) { const t = i / (n * 8); r.mueve(mez(x0, x1, t), y - a * Math.cos(t * n * Math.PI), .72); } r.sube(); };
  for (const [x, [a, b]] of PALETAS[colores].mezclas.map((m, i) => [60 + i * 270, m])) {
    r.moja(PIG[b], .9, 0); barre(x + 150, x + 105, 4, 26);
    r.moja(PIG[a], 1.25, 0); barre(x, x + 80, 6);
    r.moja(PIG[a], 1.25, 0); barre(x + 10, x + 125, 9); barre(x + 120, x + 70, 5);
  }
}

/* ---------- lienzo ---------- */
function hazLienzo(W, H, color, id) {
  const viejo = lienzo, cv = estrena('#lienzo');
  tela = TELAS[color] ? color : 'cruda';
  lienzo = new Cuadro(cv, id, W, H, { fondo: mezcla(TELAS[tela][1]), trama: .5, brillo: .1, aguada: true });
  viejo?.S.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  mano(lienzo, cv, false);
  vista = { z: 1, x: 0, y: 0 };
  Foto.coloca(W, H); encaja(); alumbra(); botones();
}
const hueco = (s = $('#sitio')) => { const p = parseFloat(getComputedStyle(s).paddingTop) || 0, m = lado.matches && innerWidth > 900 ? 14 : 0; return [s.clientWidth - m * 2, s.clientHeight - p - m * 2]; };
/* la medida de un lienzo nuevo no depende de si ahora se ve una foto */
const medidas = f => { agranda(false); const [w, h] = hueco($('#taller')), r = FORMAS[f][1] || lim(w / h, .5, 2); return [Math.round(Math.sqrt(PUNTOS * r)), Math.round(Math.sqrt(PUNTOS / r))]; };
let abajo = false;                              // con la paleta agrandada, si se ve la parte de abajo
function encaja() {                             // primero la paleta: el lienzo se queda con lo que sobra
  const t = $('#tabla').style, [pw, ph] = huecoPaleta(), P = paleta.S, a = grande() ? pw : Math.min(pw, ph * PW / P.H), alto = a * P.H / PW, falta = grande() ? Math.max(0, alto - ph) : 0;
  t.width = a + 'px'; t.height = alto + 'px';
  $('#baja').hidden = falta < 8; t.translate = `0 ${abajo ? -falta : 0}px`;
  P.mide();
  if (!lienzo) return;
  const [w, h] = hueco(), { W, H } = lienzo.S, e = Math.min(w / W, h / H), m = $('#marco').style;
  if (w <= 0 || h <= 0) return;
  const c = vista.z > 1 && mitad;             // con zoom, lo que está en el centro sigue en el centro
  m.width = W * e + 'px'; m.height = H * e + 'px';
  if (c) { const s = $('#sitio'), q = $('#marco'); vista.x = s.clientWidth / 2 - q.offsetLeft - c[0] * q.offsetWidth * vista.z; vista.y = s.clientHeight / 2 - q.offsetTop - c[1] * q.offsetHeight * vista.z; }
  mueveVista(); nitida(); mitad = centro();
}
const alumbra = () => { const a = luz * Math.PI / 180; for (const c of [lienzo, paleta]) if (c) { c.S.luz = [Math.cos(a) * .88, Math.sin(a) * .88, .44]; c.S.rever = true; } };
const botones = () => { $('#deshacer').disabled = !lienzo.historia.length; };

/* ---------- zoom: dos dedos, o la rueda del ratón ---------- */
let vista = { z: 1, x: 0, y: 0 }, mitad = null, gesto = null, trazo = null;   // trazo: la pincelada en marcha en el lienzo
const ZMAX = 8, dedos = new Map;
function mueveVista() {
  const m = $('#marco'), s = $('#sitio'), v = vista;
  if (v.z < 1.04) vista = { z: 1, x: 0, y: 0 };
  else {                                        // el centro de la pantalla siempre cae dentro del cuadro
    const cx = s.clientWidth / 2 - m.offsetLeft, cy = s.clientHeight / 2 - m.offsetTop;
    v.x = lim(v.x, cx - m.offsetWidth * v.z, cx); v.y = lim(v.y, cy - m.offsetHeight * v.z, cy);
  }
  const { z, x, y } = vista;
  m.style.transform = z === 1 ? '' : `translate(${x}px,${y}px) scale(${z})`;
  m.style.setProperty('--z', z);
  $('#encajar').hidden = z === 1;
  $('#encajar').textContent = '×' + z.toLocaleString('es', { maximumFractionDigits: 1 });
}
/* qué punto del cuadro está en el centro de la pantalla, de 0 a 1 */
const centro = () => { const s = $('#sitio'), m = $('#marco'); return [(s.clientWidth / 2 - m.offsetLeft - vista.x) / m.offsetWidth / vista.z, (s.clientHeight / 2 - m.offsetTop - vista.y) / m.offsetHeight / vista.z]; };
/* al parar, el lienzo se redibuja con el detalle que pide el zoom */
const nitida = () => { mitad = centro(); lienzo.S.zoom = vista.z; lienzo.S.mide(); lienzo.S.pinta(); };
/* acerca hasta z dejando quieto el punto (px, py) de la pantalla, que antes estaba en (ox, oy) */
const acerca = (de, z, px, py, ox = px, oy = py) => {
  const m = $('#marco'), r = $('#sitio').getBoundingClientRect(), bx = r.left + m.offsetLeft, by = r.top + m.offsetTop, k = (z = lim(z, 1, ZMAX)) / de.z;
  vista = { z, x: px - bx - (ox - bx - de.x) * k, y: py - by - (oy - by - de.y) * k };
};
{
  const s = $('#sitio'), par = () => { const [a, b] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  const o = { capture: true };
  s.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || e.target.closest('button')) return;
    const t = performance.now();
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, t });
    if (dedos.size > 2) { e.stopPropagation(); return; }
    if (dedos.size < 2) return;
    e.stopPropagation();
    /* no hay zoom con el lápiz apoyado, ni con la palma, ni a mitad de una pincelada larga */
    const [a] = dedos.values();
    if (trazo && !(trazo.tipo === 'touch' && trazo.breve())) return;
    if (conLapiz && t - conLapiz < 4000 && t - a.t > 400) return;
    trazo?.anula(); cierraCajon(); calla();
    gesto = { p: par(), v: { ...vista } };
  }, o);
  s.addEventListener('pointermove', e => {
    const q = dedos.get(e.pointerId);
    if (!q) return;
    q.x = e.clientX; q.y = e.clientY;
    if (!gesto) return;
    e.stopPropagation();
    const p = par();
    acerca(gesto.v, gesto.v.z * p.d / gesto.p.d, p.x, p.y, gesto.p.x, gesto.p.y); mueveVista();
  }, o);
  const fin = e => { if (dedos.delete(e.pointerId) && gesto && dedos.size < 2) { gesto = null; nitida(); } };
  s.addEventListener('pointerup', fin, o);
  s.addEventListener('pointercancel', fin, o);
  let tr = 0;
  s.addEventListener('wheel', e => {
    e.preventDefault();
    if (trazo) return;
    acerca(vista, vista.z * Math.exp(-lim(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? .01 : .002)), e.clientX, e.clientY); mueveVista();
    clearTimeout(tr); tr = setTimeout(nitida, 160);
  }, { passive: false });
  $('#encajar').onclick = () => { vista = { z: 1, x: 0, y: 0 }; mueveVista(); nitida(); };
}

/* ---------- la mano: dedo, ratón, lápiz o teclado ---------- */
let conLapiz = 0;                               // mientras se usa el lápiz, la palma no pinta
/* cuánto se tumba el lápiz: 0 de pie, 1 tumbado. El sensor da saltos, así que se suaviza con el tiempo */
let inclS = null, inclT = 0;
function inclina(e) {
  if (e.pointerType !== 'pen') return null;
  let alt = e.altitudeAngle;
  if (alt === undefined || (e.tiltX || e.tiltY) && alt > 1.57) { const g = Math.PI / 180; alt = Math.atan2(1, Math.hypot(Math.tan((e.tiltX || 0) * g), Math.tan((e.tiltY || 0) * g))); }
  const cae = lim((90 - alt * 180 / Math.PI - 28) / 37, 0, 1), i = cae * cae * (3 - 2 * cae), t = e.timeStamp;   // hasta 28 grados es la postura normal de la mano
  inclS = inclS === null ? i : mez(inclS, i, 1 - Math.exp(-Math.max(0, t - inclT) / 60)); inclT = t;
  return inclS;
}
function mano(cuadro, cv, pal) {
  const S = cuadro.S;
  let id = null, tipo = '', v = 0, ux, uy, ut, k = null, tecla = false, antes, seco = false;
  const xy = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return [(pal ? x : alReves(x)) * S.W, (e.clientY - r.top) / r.height * S.H]; };
  const escala = () => S.W / cv.clientWidth / (pal ? 1 : vista.z);
  const presion = e => e.pointerType === 'pen' && e.pressure ? lim(e.pressure * 1.25, .1, 1) : 0;
  const abre = (x, y, p, i = null) => {
    cierraCajon();
    pincel.incl = i;
    const m = pal && !esTrapo() && enMonton(x, y);
    if (m) { coge(m); crece(m); } else ultimo = null;
    seco = pincel.carga < .04 && !(esPincel() && pincel.agua);
    pincel.golpea = !m;
    const magro = esPincel() && pincel.agua > 0;
    if (pal) S.reloj = cuadro.ahora();
    if (pal && !$('#limpiar').dataset.si) limpiable();
    if (!pal) { if (esPincel() && seco) di('El pincel va seco: arrastra, pero no pinta. Coge color.'); else calla(); lienzo.orea(SECA); cuadro.empieza(magro, esTrapo()); antes = pincel.estado(); const t0 = performance.now(); trazo = { tipo, anula, breve: () => performance.now() - t0 < 500 || pincel.d < 14 * escala() }; }
    pincel.baja(S, x, y, p, Math.max(1.2, radio() * escala()));
    v = p; ux = x; uy = y; ut = performance.now();
  };
  const sigue = (x, y, e) => {
    const t = e.timeStamp || performance.now(), d = Math.hypot(x - ux, y - uy) / escala();
    if (d < .4) return;
    /* sin lápiz, la velocidad hace de presión: deprisa, el pincel apoya menos */
    v = mez(v, presion(e) || lim(.82 - d / Math.max(1, t - ut) * .13, .4, .82), .25);
    ux = x; uy = y; ut = t;
    if (creciendo && !enMonton(x, y)) paraDeCrecer();
    pincel.incl = inclina(e);
    pincel.mueve(x, y, v);
  };
  /* la pincelada no iba en serio: era el primer dedo de un zoom, o la palma */
  const anula = () => {
    pincel.vuelve(antes); punta();
    id = null; tecla = false; trazo = null; cuadro.anula(); mira(); airea();
  };
  const cierra = () => {
    paraDeCrecer(); pincel.sube(); id = null; tecla = false; if (!pal) { trazo = null; if (tipo === 'touch') punta(); } mira(); if (pal || !seco) Guia.trazo(pal); Guia.revisa();
    if (pal) montones(); else { cuadro.acaba(); botones(); airea(); }
    guardaLuego();
  };
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') { conLapiz = performance.now(); if (id != null && tipo === 'touch') pal ? cierra() : anula(); }
    else if (e.pointerType === 'touch' && !pal && conLapiz && performance.now() - conLapiz < 4000) return;
    if (e.button || id != null || gesto || ocupado && !pal) return;
    if (tecla) cierra();
    id = e.pointerId; tipo = e.pointerType;
    try { cv.setPointerCapture(id); } catch {}
    inclS = null;
    abre(...xy(e), presion(e) || .62, inclina(e));
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') conLapiz = performance.now();
    if (!pal && id === null && e.pointerType !== 'touch') punta(...xy(e), inclina(e));
    if (e.pointerId !== id) return;
    const l = e.getCoalescedEvents?.() || [];
    for (const x of l.length ? l : [e]) sigue(...xy(x), x);
    if (!pal) punta(...xy(e), pincel.incl);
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
    if (D && espejo) D[0] *= -1;                // en espejo, la flecha va hacia donde se ve
    k = k || [S.W / 2, S.H / 2];
    if (e.key === ' ') { if (e.repeat) return; if (tecla) cierra(); else { abre(...k, .65); tecla = true; } }
    else { const g = e.shiftKey ? 30 : 11; k = [lim(k[0] + D[0] * g, 0, S.W), lim(k[1] + D[1] * g, 0, S.H)]; if (tecla) pincel.mueve(...k, .65); }
    punta(...k);
  });
  cv.addEventListener('blur', () => { if (tecla) cierra(); punta(); });
}
/* huella de cada útil vista desde arriba, en píxeles. x: a lo ancho; y: hacia donde va el trazo. R: medio ancho; g: medio grueso mínimo */
const barra = (x0, x1, g) => `M${x0} ${-g}H${x1}V${g}H${x0}Z`, ovalo = (R, r) => `M${-R} 0A${R} ${r} 0 1 0 ${R} 0A${R} ${r} 0 1 0 ${-R} 0Z`;
const HUELLAS = {
  pincel: (R, g, I) => ovalo(R, Math.max(g, R * (.34 + .3 * I))),
  plano: (R, g, I) => barra(-R, R, Math.max(g, R * (.13 + .26 * I))),
  redondo: (R, g) => ovalo(Math.max(R, g), Math.max(R, g)),
  abanico: (R, g) => { const t = Math.max(g, R * .1), y = R * .2; return `M${-R} ${-y - t}Q0 ${y * 3 - t} ${R} ${-y - t}V${-y + t}Q0 ${y * 3 + t} ${-R} ${-y + t}Z`; }};
HUELLAS.trapo = R => 'M' + Array.from({ length: 28 }, (_, i) => { const t = i / 28 * 2 * Math.PI, b = R * pincel.borde(t); return `${(b * Math.cos(t)).toFixed(2)} ${(b * Math.sin(t)).toFixed(2)}`; }).join('L') + 'Z';
/* espátula y cuñas: el filo, con los dientes que tocan de verdad */
const dientes = (R, g) => {
  const t = pincel.toca, n = t.length; let d = '';
  for (let j = 0; j < n; j++) if (t[j]) { const i = j; while (j < n && t[j]) j++; d += barra(R * (1 - 2 * j / n), R * (1 - 2 * i / n), g); }
  return d;
};
/* la huella sobre el lienzo; sin sitio, se esconde. Mientras se pinta, abre y gira como el trazo */
function punta(x, y, i) {
  const v = $('#punta'), q = v.style, F = pincel.forma, hoja = esHoja(), I = i || 0, z = vista.z;
  if (x === undefined) { q.opacity = 0; return; }
  const p = pincel.S ? pincel.p : .6, R = radio() / z * (hoja || esTrapo() ? 1 : (F ? F.ancho(p) : .5 + .62 * p) * (1 + (F ? F.tumba : .7) * I));
  const d = hoja ? dientes(R, 2.5 / z) : HUELLAS[util](R, 2 / z, I);
  for (const l of v.children) l.setAttribute('d', d);
  q.transform = `translate(${x / lienzo.S.W * $('#marco').clientWidth}px,${y / lienzo.S.H * $('#marco').clientHeight}px) rotate(${esTrapo() ? 0 : (pincel.a ?? pincel.ult ?? (hoja ? -.6 : -Math.PI / 2)) - Math.PI / 2}rad)`; q.opacity = 1;
}

/* ---------- guardar en el aparato ---------- */
let pend = 0;
const guardaYa = async () => {
  if (document.hidden) lienzo?.orea();
  clearTimeout(pend); pend = 0;
  guardaManojo();
  const c = lienzo, f = ficha, p = paleta?.guarda();
  if (!c || !f) return true;
  if (c.abierto) { guardaLuego(); return false; }
  if (c.sucias.size) { f.tocado = Date.now(); f.paleta ??= colores; Cuadro.datos.pon(LLAVE + f.id, f); }
  const bien = await c.guarda(); await p;
  if (!bien && !c.abierto && !avisado) { avisado = true; di('Este aparato no deja guardar más. Usa «Guardar imagen» para no perder el cuadro.', 9000); }
  return bien;
};
const guardaLuego = () => { clearTimeout(pend); pend = setTimeout(guardaYa, 700); };
let avisado = false;
addEventListener('pagehide', guardaYa);
document.addEventListener('visibilitychange', () => { if (document.hidden) guardaYa(); });

/* ---------- los cuadros ---------- */
/* cada cuadro tiene su ficha en `datos`, y sus losas con el nombre de su id. La ficha: { id, W, H, tela, creado, tocado, mini, paleta, tubos, visor, cuadricula }; los tres últimos, solo si se usan */
const LLAVE = 'cuadro-', REF = 'foto-';         // REF: su foto de referencia, aparte, para que la ficha no pese
let ficha = null, ocupado = false;              // ocupado: cambiando de cuadro; mientras, no se pinta
const todos = async () => (await Cuadro.datos.grupo(LLAVE)).sort((a, b) => b.tocado - a.tocado);
const sinPintar = () => !lienzo.seco && !lienzo.S.h.some(v => v > 0);
const enBlanco = () => !Foto.foto && sinPintar();   // con una foto puesta ya es un cuadro empezado
const retrata = () => {
  const S = lienzo.S, e = 480 / Math.max(S.W, S.H), c = Object.assign(document.createElement('canvas'), { width: S.W * e, height: S.H * e });
  S.pinta(); if (!S.cv.width) return;
  c.getContext('2d').drawImage(S.cv, 0, 0, c.width, c.height); ficha.mini = c.toDataURL('image/jpeg', .84);
};
const tira = async id => { await Cuadro.datos.borra(LLAVE + id); await Cuadro.datos.borra(REF + id); await Cuadro.olvida(id); if (paleta?.nombre === cristalDe(id)) paleta.sucias.clear(); await Cuadro.olvida(cristalDe(id)); };
const pregunta = (t, p, si) => new Promise(f => {
  const d = $('#duda'); $('#duda-t').textContent = t; $('#duda p').textContent = p; $('#duda [value=si]').textContent = si;
  d.returnValue = 'no'; d.onclose = () => f(d.returnValue === 'si'); d.showModal();
});
async function abreCuadro(f) {
  const r = await Cuadro.datos.lee(REF + f.id);
  ficha = f; Foto.pon(r?.datos ? r : null, f.visor, [f.W, f.H]); hazLienzo(f.W, f.H, f.tela, f.id); cuadricula(f.cuadricula);
  Cuadro.datos.pon('actual', f.id);
  coloresDe(f); if (!ensayo && paleta.nombre !== nombrePaleta()) await hazPaleta();
  await lienzo.recupera(); botones();
}
async function nuevoCuadro(forma, color, foto = null) {
  const t = Date.now(), [W, H] = medidas(forma);
  ficha = { id: 'lienzo-' + t.toString(36), W, H, tela: color, creado: t, tocado: t, paleta: colores, ...colores === MIA && { tubos: [...mios] } };
  Foto.pon(foto); hazLienzo(W, H, color, ficha.id); cuadricula(foto ? rayas : 0);
  Cuadro.datos.pon('actual', ficha.id); Cuadro.datos.pon(LLAVE + ficha.id, ficha);
  if (foto) Cuadro.datos.pon(REF + ficha.id, foto);
  coloresDe(ficha); if (colores === MIA && !ensayo) await hazPaleta({ lleva: true });   // el lienzo es nuevo; el cristal, el mismo
  try { navigator.storage?.persist?.(); } catch {}
}
/* antes de cambiar de cuadro, el de ahora tiene que estar a salvo. Si está en blanco, no se guarda. suelta: tampoco si solo tiene una foto, que se va con el lienzo nuevo. aparta: se guarda aunque esté en blanco */
async function cambia(f, suelta = false, aparta = false) {
  if (ocupado || lienzo.abierto) return false;
  ocupado = true;
  try {
    lienzo.orea(); clearTimeout(ta);
    if (!aparta && (enBlanco() || suelta)) { clearTimeout(pend); lienzo.sucias.clear(); await lienzo.guarda(); await tira(ficha.id); }
    else {
      retrata();
      if (!(await guardaYa() && await Cuadro.datos.pon(LLAVE + ficha.id, ficha) !== false) && !await pregunta('Este cuadro no se ha guardado', 'El navegador no lo permite; quizá no queda sitio. Si sigues, lo pierdes. Puedes volver y usar «Guardar imagen».', 'Seguir y perderlo')) return false;
    }
    await f();
    return true;
  } finally { ocupado = false; }
}

/* da un archivo al pintor. Devuelve si ha salido */
const hoy = () => { const d = new Date; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`; };
async function entrega(b, nombre, bien, di) {
  if (window.claude?.use) {                     // dentro de claude.ai la descarga la hace la página que lo contiene
    try {
      const bajar = await Promise.race([window.claude.use('downloads'), new Promise(f => setTimeout(f, 8000, null))]);
      if (!bajar) throw 0;
      await bajar.save({ filename: nombre, data: b }); di(bien); return true;
    } catch (e) { di(e?.code === 'declined' ? 'No se ha guardado.' : e?.code === 'too_large' ? 'Pesa demasiado para guardarlo aquí. Ábrelo en el navegador.' : 'Aquí no se ha podido guardar. Prueba en el navegador.'); return false; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: nombre });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); di(bien);
  return true;
}

/* la galería */
const cuando = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
async function expone() {
  const l = (await todos()).filter(f => f.id !== ficha.id || !enBlanco());
  $('#sala').innerHTML = '<li><button id="estrenar"><b aria-hidden="true">+</b>Lienzo nuevo</button></li>' + l.map(f => {
    const c = cuando(f.tocado), si = f.id === ficha.id;
    return `<li${si ? ' class="si"' : ''}><button data-id="${f.id}" aria-label="${si ? 'Seguir con este cuadro' : 'Abrir el cuadro'} del ${c}"><i>${f.mini ? `<img src="${f.mini}" alt="" width="${f.W}" height="${f.H}">` : ''}</i>${si ? 'Abierto ahora' : c}</button><button class="quita" data-quita="${f.id}" aria-label="Borrar el cuadro del ${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5"/></svg></button></li>`;
  }).join('');
  const c = +recuerda('copia') || 0, n = l.filter(f => f.tocado > c).length;
  $('#copiar').disabled = !l.length;
  informa(!l.length ? '' : !c ? 'Todavía no has hecho ninguna copia.' : `Última copia: ${cuando(c)}. ${n ? `Desde entonces has pintado en ${n === 1 ? 'un cuadro' : n + ' cuadros'}.` : 'Está al día.'}`);
}
const informa = t => { $('#estado').textContent = t; };

/* si pasa una semana con algo pintado y sin copiar, lo recuerda al abrir. «Luego» lo calla dos días; pintar, hasta la próxima vez */
const DIA = 864e5, AVISA = 7, CALLA = 2;
const callaAviso = () => { $('#aviso').hidden = true; };
async function avisaCopia() {
  const t = Date.now(), c = +recuerda('copia') || 0, n = (await todos()).filter(f => f.tocado > c && (f.id !== ficha.id || !enBlanco())).length;
  callaAviso();
  if (!n || Guia.activa) return;
  let d = +recuerda('sin-copia') || 0;          // desde cuándo hay algo sin copiar
  if (d <= c || d > t) recuerda('sin-copia', d = t);
  if (t - d < AVISA * DIA || Math.abs(t - (+recuerda('copia-luego') || 0)) < CALLA * DIA) return;
  $('#aviso p').textContent = `${n === 1 ? 'Un cuadro' : n + ' cuadros'} sin copia desde hace ${Math.floor((t - d) / DIA)} días.`;
  $('#aviso').hidden = false;
}
$('#copia-luego').onclick = () => { recuerda('copia-luego', Date.now()); callaAviso(); };
$('#copia-ya').onclick = async () => { await $('#cuadros').onclick(); if ($('#galeria').open) $('#copiar').click(); };
$('#marco').addEventListener('pointerdown', callaAviso);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ficha && !ocupado) avisaCopia(); });

/* copia de seguridad: todos los cuadros en un archivo */
$('#copiar').onclick = async () => {
  if (ocupado) return;
  ocupado = true; $('#galeria').inert = true;
  try {
    const t = Date.now(), l = (await todos()).filter(f => f.id !== ficha.id || !enBlanco());
    const b = await Copia.hace(l, Cuadro.losas, async id => (await Cuadro.datos.lee(REF + id))?.datos, n => informa(`Preparando la copia: cuadro ${n} de ${l.length}…`));
    informa('Copia lista.');
    if (await entrega(b, `oleo-copia-${hoy()}.zip`, `Copia hecha: ${l.length === 1 ? 'un cuadro' : l.length + ' cuadros'}, ${(b.size / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB. Guárdala fuera de este aparato.`, informa)) { recuerda('copia', t); callaAviso(); }
  } catch { informa('No se ha podido hacer la copia. Tus cuadros siguen aquí.'); }
  finally { ocupado = false; $('#galeria').inert = false; }
};
/* al recuperar no se pisa nada: si el cuadro de aquí ha cambiado, el de la copia entra como otro */
$('#traer').onclick = () => { if (!ocupado) $('#archivo').click(); };
$('#archivo').onchange = async e => {
  const a = e.target.files[0]; e.target.value = '';
  if (!a || ocupado) return;
  ocupado = true; $('#galeria').inert = true;
  let nuevos = 0, estaban = 0, mal = 0, lleno = false, fallo = false;
  try {
    const hay = new Map((await todos()).map(f => [f.id, f.tocado]));
    informa('Leyendo la copia…');
    for await (const q of Copia.lee(a)) {
      if (!q) { mal++; continue; }
      const f = q.ficha, base = f.id;
      if (!TELAS[f.tela]) f.tela = 'cruda';
      if (hay.has(f.id) && hay.get(f.id) !== f.tocado) f.id = `${base}-${f.tocado.toString(36)}`;
      if (hay.get(f.id) === f.tocado) { estaban++; continue; }
      if (hay.has(f.id)) f.id = `${base}-${Date.now().toString(36)}`;
      const r = q.referencia && await Foto.revisa(q.referencia);
      if (await Cuadro.mete(f.id, q.losas) === false || r && await Cuadro.datos.pon(REF + f.id, r) === false || await Cuadro.datos.pon(LLAVE + f.id, f) === false) { await tira(f.id); lleno = true; break; }
      hay.set(f.id, f.tocado); nuevos++;
      informa(`Recuperando: ${nuevos}…`);
    }
  } catch { fallo = true; }
  await expone();
  const n = (v, uno, varios) => v ? [v === 1 ? uno : `${v} ${varios}`] : [];
  informa(fallo && !nuevos && !estaban ? 'Ese archivo no es una copia de Óleo, o está dañado.' : [...n(nuevos, 'Un cuadro recuperado', 'cuadros recuperados'), ...n(estaban, 'Uno ya estaba', 'ya estaban'), ...n(mal, 'Uno está dañado y no se ha podido abrir', 'están dañados y no se han podido abrir'), ...lleno ? ['No queda sitio para más'] : [], ...fallo ? ['El archivo está incompleto'] : []].join('. ') + '.');
  ocupado = false; $('#galeria').inert = false;
};
$('#cuadros').onclick = async () => {
  if (ocupado || lienzo.abierto) return;
  cierraCajon();
  if (!enBlanco()) { retrata(); await guardaYa(); await Cuadro.datos.pon(LLAVE + ficha.id, ficha); }
  await expone(); $('#galeria').showModal();
};
$('#sala').onclick = async e => {
  const b = e.target.closest('button'), l = await todos();
  if (!b) return;
  if (b.id === 'estrenar') { pideLienzo(); return; }
  if (b.dataset.id) {
    const f = l.find(q => q.id === b.dataset.id);
    if (f && (f.id === ficha.id || await cambia(() => abreCuadro(f)))) $('#galeria').close();
    return;
  }
  const id = b.dataset.quita;
  if (ocupado || !await pregunta('¿Borrar este cuadro?', 'No se puede recuperar.', 'Borrar')) return;
  ocupado = true;
  try {
    if (id === ficha.id) {
      clearTimeout(pend); clearTimeout(ta); lienzo.sucias.clear(); await lienzo.guarda(); await tira(id);
      const [otro] = l.filter(f => f.id !== id);
      await (otro ? abreCuadro(otro) : nuevoCuadro('ajustado', tela));
    } else await tira(id);
    await expone();
  } finally { ocupado = false; }
};

/* ---------- mandos ---------- */
/* cada pincel tiene su grosor; la espátula, las cuñas y el trapo comparten otro */
let tp = 0;
/* enseña un momento la huella en medio del lienzo */
const enMedio = () => {
  const a = $('#sitio').getBoundingClientRect(), b = $('#marco').getBoundingClientRect();
  punta(alReves((a.left + a.width / 2 - b.left) / b.width) * lienzo.S.W, (a.top + a.height / 2 - b.top) / b.height * lienzo.S.H);
  clearTimeout(tp); tp = setTimeout(punta, 900);
};
$('#ancho').oninput = () => { abulta(); if (esPincel()) { manojo[cual].ancho = +$('#ancho').value; dibuja(cual); guardaLuego(); } else recuerda('ancho', $('#ancho').value); enMedio(); };
/* este botón limpia el pincel; el trapo que frota el lienzo es un útil */
$('#trapo').onclick = () => { pincel.trapo(); ultimo = null; mira(); Guia.revisa(); guardaLuego(); if (!esPincel() || !unaVez('enjuagar')) di(esPincel() ? 'Pincel limpio. Pásalo por la pintura fresca para fundirla.' : 'Limpia. Pásala por la pintura fresca.'); };
/* trementina: al evaporarse, la aguada agarra y se puede pintar encima sin arrastrarla. Con trementina o el trapo aún se levanta, hasta «Secar» */
const SECA = 20000;                             // lo que tarda en evaporarse, en milisegundos. En el estudio son minutos
let ta = 0;
const airea = (ms = 1000) => {
  clearTimeout(ta);
  if (lienzo.frescas.size) ta = setTimeout(() => { const n = lienzo.frescas.size, falta = lienzo.orea(SECA, 10); if (lienzo.frescas.size < n) guardaLuego(); airea(falta ? 20 : 1000); }, ms);
};
/* el cuenco: un toque moja el pincel, y suelta en él algo de color. Otro toque, o quedarse encima, lo moja más. Empapado, chorrea */
let mojando = 0;
const paraDeMojar = () => { clearInterval(mojando); mojando = 0; };
const moja = w => { pincel.agua = lim(w, 0, 1); mira(); };
const diMojado = () => { const w = pincel.agua; di(w < .55 ? 'Mojado: la pintura corre más.' : w < .85 ? 'Muy mojado: aguada transparente.' : 'Empapado: en el lienzo, chorrea.', 2200); };
const mete = () => {
  if (!esPincel() || pincel.S) return;
  cierraCajon(); ultimo = null;
  if (pincel.carga > .03) for (let i = 0; i < pincel.L.length; i++) pincel.L[i] *= .94;
  moja(pincel.agua < .38 ? .4 : pincel.agua < .68 ? .7 : 1);
  if (!unaVez('trementina')) diMojado();
  guardaLuego();
};
$('#trementina').addEventListener('pointerdown', e => {
  if (e.button || !esPincel() || pincel.S) return;
  mete(); paraDeMojar();
  const t = performance.now(), u = pincel;
  mojando = setInterval(() => {
    if (performance.now() - t < 400) return;
    if (pincel !== u || pincel.S || pincel.agua >= 1) { paraDeMojar(); return; }
    moja(pincel.agua + .03); diMojado();
  }, 60);
});
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('#trementina').addEventListener(n, paraDeMojar);
$('#trementina').addEventListener('contextmenu', e => e.preventDefault());
$('#trementina').onclick = e => { if (!e.detail) mete(); };   // con el teclado
const DICE = { pincel: 'Lengua de gato. Sirve para todo.', plano: 'Plano. Trazo ancho de bordes limpios.', redondo: 'Redondo. Suave, línea fina; fuerte, se abre.', abanico: 'Abanico. Hierba, hojas y fundidos.', espatula: 'Espátula. A lo largo del filo, una línea; de través, extiende. Otro toque aquí gira la hoja.', lisa: 'Cuña lisa. Arrastra la pintura fresca.', peine: 'Cuña de peine. Abre surcos.', mellada: 'Cuña mellada. Cada pasada sale distinta.', trapo: 'Trapo. Frota para sacar luces.' };
/* otro toque en la espátula, ya en la mano, gira la hoja un octavo de vuelta */
const gira = () => {
  if (pincel.S) return false;
  pincel.gira(Math.PI / 4); enMedio();
  di(['Filo vertical', 'Filo inclinado', 'Filo horizontal', 'Filo inclinado'][Math.round(pincel.a / Math.PI * 4) % 4] + '. A lo largo del filo, traza una línea; de través, extiende.', 4000);
  return true;
};
/* los globos: las formas del pincel, las cuñas y las maneras de mirar. Salen junto a su botón, sin taparlo */
const GLOBOS = ['#puntas', '#cunyas', '#mirar'];
const cierraGlobos = () => { for (const g of GLOBOS) $(g).hidden = true; $('#mira').setAttribute('aria-expanded', false); };
function abreGlobo(g, boton) {
  const si = $(g).hidden; cierraCajon();
  if (!si) return false;
  const v = $(g), q = v.style; v.hidden = false;
  const b = boton.getBoundingClientRect(), u = $('#utiles').getBoundingClientRect(), w = v.offsetWidth, h = v.offsetHeight, m = 8;
  const izq = $('main').classList.contains('zurdo') ? u.left - w - 22 : u.right + 22;
  q.left = (lado.matches ? izq : lim(b.left + b.width / 2 - w / 2, m, innerWidth - w - m)) + 'px';
  q.top = (lado.matches ? lim(b.top + b.height / 2 - h / 2, m, Math.max(m, innerHeight - h - m)) : u.top - h - m) + 'px';
  return true;
}
/* elige un útil y dice qué hace. La primera vez, lo que confunde */
const usa = n => {
  if (n === 'espatula' && util === n) { cierraCajon(); return gira(); }
  const antes = manojo[cual].forma;
  if (!elige(n)) return false;
  if (!(n === 'trapo' ? unaVez('trapo') : manojo[cual].forma !== antes && unaVez('forma'))) di(DICE[util]);
  return true;
};
/* otro toque en lo que ya llevas lo cambia: el pincel, de forma; la cuña, de filo; la espátula, de giro */
$('#hojas').onclick = e => { const b = e.target.closest('[data-n]'); if (!b || pincel.S) return; if (b.id === 'cunya' && esCunya(util)) abreGlobo('#cunyas', b); else if (usa(b.dataset.n)) cierraCajon(); };
$('#manojo').onclick = e => { const b = e.target.closest('button'); if (!b || pincel.S) return; if (esPincel() && +b.dataset.i === cual) { abreGlobo('#puntas', b); return; } cierraCajon(); toma(+b.dataset.i); };
$('#puntas').onclick = $('#cunyas').onclick = e => { const b = e.target.closest('[data-n]'); if (b && usa(b.dataset.n)) cierraCajon(); };
const deshace = () => { if (lienzo.abierto) return; if (lienzo.deshace()) guardaLuego(); botones(); airea(); };
$('#deshacer').onclick = deshace;

const cierraCajon = () => { cierraGlobos(); $('#cajon').classList.remove('si'); $('#mas').setAttribute('aria-expanded', false); };
$('#mas').onclick = () => { const si = !$('#cajon').classList.contains('si'); cierraCajon(); $('#cajon').classList.toggle('si', si); $('#mas').setAttribute('aria-expanded', si); };
const acto = (id, f) => { $(id).onclick = () => { cierraCajon(); f(); botones(); guardaLuego(); }; };
acto('#secar', () => { lienzo.seca(); di('Seco. Lo que pintes ahora queda encima.'); });
acto('#raspar', () => { lienzo.raspa(); di('Raspado. Encima se pinta muy bien.'); });
/* la paleta, al otro lado, para no cruzar el brazo por encima del cuadro */
const ponLado = si => { $('main').classList.toggle('zurdo', si); $('#lado').setAttribute('aria-checked', si); };
$('#lado').onclick = () => { const si = !$('main').classList.contains('zurdo'); recuerda('zurdo', si ? 1 : 0); ponLado(si); cierraCajon(); };
ponLado(recuerda('zurdo') === '1');
function agranda(si) {
  $('main').classList.toggle('grande', si); abajo = false; $('#agranda').setAttribute('aria-pressed', si); apuntaBaja();
  if (paleta) encaja();
}
const apuntaBaja = () => { $('#baja').classList.toggle('arriba', abajo); $('#baja').setAttribute('aria-label', `Ver la parte de ${abajo ? 'arriba' : 'abajo'} de la paleta`); };
$('#agranda').onclick = () => { if (paleta.abierto || trazo || gesto) return; cierraCajon(); agranda(!grande()); };
$('#baja').onclick = () => { if (paleta.abierto) return; abajo = !abajo; apuntaBaja(); encaja(); };
$('#luz').oninput = e => { luz = +e.target.value; recuerda('luz', luz); alumbra(); };

/* la imagen sale al doble de tamaño, con su relieve y su luz */
$('#guardar').onclick = async () => {
  cierraCajon();
  const S = lienzo.S, cv = S.cv, nombre = `oleo-${hoy()}.png`;
  if (S.gl) { cv.width = S.W * 2; cv.height = S.H * 2; S.rever = true; }
  S.pinta();
  const b = await new Promise(f => { cv.toBlob(f, 'image/png'); S.mide(); S.pinta(); });
  if (!b) { di('No se ha podido crear la imagen.'); return; }
  await entrega(b, nombre, 'Imagen guardada.', di);
};

/* paletas: colores y tabla */
const muestrario = () => {
  const op = (g, n, t, i, si) => `<label><input type="radio" name="${g}" value="${n}"${si ? ' checked' : ''}>${i}<span>${t}</span></label>`;
  $('#colores').innerHTML = '<legend>Colores</legend>' + [...Object.entries(PALETAS), [MIA, { nombre: 'Elegir tubos', tubos: mios }]].map(([n, p]) => op('colores', n, p.nombre, `<b>${p.tubos.map(t => `<i style="background:${css(PIG[t])}"></i>`).join('')}</b>`, n === colores)).join('');
  $('#cajatubos').hidden = colores !== MIA;
  $('#cajatubos').innerHTML = '<legend>En el cristal</legend>' + TUBOS.map(n => `<label><input type="checkbox" value="${n}"${mios.includes(n) ? ' checked' : ''}><i style="background:${css(PIG[n])}"></i><span>${NOMBRES[n]}</span></label>`).join('');
  $('#tablas').innerHTML = '<legend>Dónde mezclas</legend>' + Object.entries(TABLAS).map(([n, t]) => op('tabla', n, t.nombre, `<i class="${n}" style="background-color:${css(mezcla(t.color))}"></i>`, n === tabla)).join('');
};
$('#paletas').onclick = () => { cierraCajon(); if (ocupado || paleta.abierto) return; $('#elige-p').textContent = ''; muestrario(); $('#elige').showModal(); };
const apuntaColores = () => { ficha.paleta = colores; if (mios.length) ficha.tubos = [...mios]; Cuadro.datos.pon(LLAVE + ficha.id, ficha); guardaLuego(); };
$('#colores').onchange = async e => {
  const n = e.target.value, lleva = n === MIA && !mios.length;   // la primera vez se parte de lo que hay en el cristal
  await haciendo;
  if (lleva) mios = [...tubos()];
  colores = n; duenyo = ficha.id; if (n !== MIA) recuerda('color', n);
  apuntaColores(); $('#elige-p').textContent = ''; const p = hazPaleta({ lleva }); muestrario(); $(`#colores [value=${n}]`).focus(); await p;
};
$('#cajatubos').onchange = async e => {
  const { value: n, checked: si } = e.target;
  await haciendo;
  const no = si ? mios.length >= CABEN && `Caben ${CABEN} montones. Quita uno para sacar otro.` : mios.length < 2 && 'Deja al menos un tubo en el cristal.';
  if (no) e.target.checked = !si; else if (si !== mios.includes(n)) { sacaTubo(n, si); apuntaColores(); }
  $('#elige-p').textContent = no || '';
  $('#colores label:last-child b').innerHTML = mios.map(t => `<i style="background:${css(PIG[t])}"></i>`).join('');
};
$('#tablas').onchange = e => { ponTabla(e.target.value); recuerda('tabla', tabla); };
/* limpiar deja los montones y quita las mezclas. Hasta que se vuelve a tocar la paleta, se puede deshacer */
const limpiable = (si = true) => { const b = $('#limpiar'); b.textContent = si ? 'Limpiar' : 'Recuperar'; b.setAttribute('aria-label', si ? 'Limpiar la paleta' : 'Recuperar las mezclas'); b.dataset.si = si ? 1 : ''; if (si && paleta) paleta.historia.length = 0; };
$('#limpiar').onclick = () => {
  if (paleta.abierto) return;
  cierraCajon();
  if ($('#limpiar').dataset.si) { paleta.historia.length = 0; paleta.entero(['h', 'k'], S => S.limpia()); montones(); limpiable(false); di('Paleta limpia.'); }
  else { paleta.deshace(); montones(); limpiable(); di('Mezclas recuperadas.'); }
  guardaLuego();
};

/* lienzo nuevo */
$('#formas').insertAdjacentHTML('beforeend', Object.entries(FORMAS).map(([n, [t, r]], i) => `<label><input type="radio" name="forma" value="${n}"${i ? '' : ' checked'}><i data-r="${r}"></i>${t}</label>`).join(''));
$('#fondos').insertAdjacentHTML('beforeend', Object.entries(TELAS).map(([n, [t, q]]) => `<label><input type="radio" name="tela" value="${n}"><i style="background:${css(mezcla(q))}"></i>${t}</label>`).join(''));
const pideLienzo = $('#nuevo').onclick = () => {
  cierraCajon();
  const [w, h] = hueco($('#taller'));
  for (const i of document.querySelectorAll('#formas i')) { const r = +i.dataset.r || lim(w / h, .5, 2), a = r > 1 ? 40 / r : 40; i.style.height = a + 'px'; i.style.width = a * r + 'px'; }
  $(`#fondos [value=${tela}]`).checked = true;
  $('#otro').returnValue = 'no';
  $('#otro').showModal();
};
$('#otro').onclose = async () => {
  if ($('#otro').returnValue !== 'si') return;
  const v = n => $(`#otro [name=${n}]:checked`).value;
  /* si solo habías puesto la foto, se viene al lienzo nuevo */
  const foto = !ocupado && sinPintar() ? Foto.foto : null;
  if (await cambia(() => nuevoCuadro(v('forma'), v('tela'), foto), !!foto)) $('#galeria').close();
};

/* ---------- foto de referencia y maneras de mirar ---------- */
Foto.empieza({ abierta: recuerda('foto-abierta') !== '0', parte: +recuerda('foto-parte'), libre: () => !trazo && !gesto,
  cambio: (si, parte) => { recuerda('foto-abierta', si ? 1 : 0); recuerda('foto-parte', parte); } });
$('#referencia').onclick = () => { cierraCajon(); if (ocupado) return; if (Foto.foto) { $('#ref').returnValue = 'no'; $('#ref').showModal(); } else $('#archivo-foto').click(); };
$('#ref').onclose = () => { const v = $('#ref').returnValue; if (v === 'otra') $('#archivo-foto').click(); else if (v === 'quita') ponFoto(null); };
$('#archivo-foto').onchange = async e => {
  const a = e.target.files[0]; e.target.value = '';
  if (!a || ocupado) return;
  ocupado = true;                               // que no cambie el cuadro mientras se lee
  try { await ponFoto(await Foto.prepara(a)); } catch { di('Esa foto no se puede abrir aquí. Prueba con una en JPG o PNG.', 5000); } finally { ocupado = false; }
};
async function ponFoto(f) {
  const bien = await (f ? Cuadro.datos.pon(REF + ficha.id, f) : Cuadro.datos.borra(REF + ficha.id));
  Foto.pon(f); if (f) Foto.abre(true);
  delete ficha.visor; marcaMirar();
  ficha.tocado = Date.now(); Cuadro.datos.pon(LLAVE + ficha.id, ficha);
  di(!f ? 'Foto quitada.' : bien === false ? 'La foto se ve, pero este aparato no la ha podido guardar.' : 'Foto puesta. Arrastra la barra para darle más o menos sitio; un toque la esconde.', 5000);
}
/* entornar los ojos: el cuadro y la foto en grises, para comparar los valores. La paleta sigue en color */
$('#gris').onclick = () => {
  const si = $('#taller').classList.toggle('gris'); marcaMirar();
  di(si ? 'En grises, para ver los valores. El cuadro sigue en color.' : 'En color.', si ? 3200 : 1200);
};

/* espejo: se ven al revés el cuadro y la foto, para cazar errores de dibujo. Se puede pintar; el cuadro no se da la vuelta */
let espejo = false, rayas = 0;
const alReves = x => espejo ? 1 - x : x;        // de un sitio de la pantalla a uno del cuadro, de 0 a 1
$('#espejo').onclick = () => {
  if (trazo || gesto) return;
  const m = $('#marco'), c = 1 - centro()[0];   // con zoom, se sigue viendo la misma parte del cuadro
  espejo = !espejo; $('#taller').classList.toggle('espejo', espejo); punta(); Foto.espejo(espejo);
  if (vista.z > 1) { vista.x = $('#sitio').clientWidth / 2 - m.offsetLeft - c * m.offsetWidth * vista.z; mueveVista(); mitad = centro(); }
  marcaMirar(); di(espejo ? 'En espejo. Puedes pintar así; el cuadro no se da la vuelta.' : 'Al derecho.', espejo ? 3200 : 1200);
};
/* cuadrícula: cada cuadro recuerda la suya */
const REJAS = [0, 3, 4, 6];
function cuadricula(n) { rayas = REJAS.includes(n) ? n : 0; Foto.raya($('#cara .rejilla'), rayas); Foto.cuadricula(rayas); marcaMirar(); }
$('#cuadricula').onclick = () => {
  if (ocupado) return;
  cuadricula(REJAS[(REJAS.indexOf(rayas) + 1) % REJAS.length]);
  ficha.cuadricula = rayas; Cuadro.datos.pon(LLAVE + ficha.id, ficha);
  di(!rayas ? 'Sin cuadrícula.' : `Cuadrícula de ${rayas} × ${rayas}.${Foto.foto && !Foto.visor && !Foto.entera ? ' En la foto marca el trozo con la forma de tu lienzo; con «Visor» eliges otro.' : ''}`, !rayas ? 1200 : 3600);
};
/* visor: qué trozo de la foto se pinta, con la forma del lienzo */
$('#encuadre').onclick = () => {
  if (ocupado || trazo || gesto) return;
  if (Foto.mirando) { Foto.cierraVisor(); return; }
  if (!Foto.foto) { di('El visor encuadra la foto de referencia. Pon antes una, en «Más».', 4000); return; }
  cierraCajon();
  Foto.abreVisor(v => {
    if (v) ficha.visor = v; else delete ficha.visor;
    ficha.tocado = Date.now(); Cuadro.datos.pon(LLAVE + ficha.id, ficha);
    Foto.abre(true); marcaMirar(); di(v ? 'Encuadrada, con la forma de tu lienzo.' : 'Toda la foto.', 2000);
  });
};
function marcaMirar() {
  const gris = $('#taller').classList.contains('gris'), si = { gris, cuadricula: !!rayas, espejo, encuadre: !!Foto.visor };
  for (const n in si) $('#' + n).setAttribute('aria-pressed', si[n]);
  $('#cuadricula span').textContent = rayas ? `${rayas} × ${rayas}` : 'Cuadrícula';
  $('#cuadricula').setAttribute('aria-label', rayas ? `Cuadrícula de ${rayas} por ${rayas}` : 'Cuadrícula');
  $('#mira').classList.toggle('activa', Object.values(si).some(Boolean));
}
const abreMirar = b => { const si = abreGlobo('#mirar', b); $('#mira').setAttribute('aria-expanded', si); if (si) unaVez('mirar'); };
$('#mira').onclick = () => abreMirar($('#mira'));
$('#mira-movil').onclick = () => abreMirar($('#mas'));   // en el móvil no cabe con los útiles
$('#taller').addEventListener('pointerdown', cierraGlobos);

/* ---------- introducción ---------- */
/* cómo se usa: los dibujos se copian de los propios mandos */
$('#como').onclick = () => {
  cierraCajon();
  for (const h of document.querySelectorAll('#ayuda [data-de]')) { h.querySelector('svg')?.remove(); h.prepend($(h.dataset.de).querySelector('svg').cloneNode(true)); }
  $('#ayuda').showModal(); $('#ayuda').scrollTop = 0;
};
$('#repite').onclick = () => { $('#ayuda').close(); ensaya(); };

/* al repetir los pasos, lo tuyo se aparta aquí: el cuadro, los pinceles y la paleta. En el aparato no se toca hasta salir, así
   que si la app se cierra a medias, al abrirla vuelve todo. El lienzo de prueba sí se guarda, como cualquier cuadro */
const ENSAYO = 'paleta-ensayo';
let ensayo = null;
/* durante los pasos, «Más» descansa: así no se cambia de cuadro ni de paleta a mitad */
const descansa = si => { cierraCajon(); for (const b of document.querySelectorAll('#mas,#cajon button')) b.disabled = si; };
async function ensaya() {
  if (Guia.activa || ensayo || ocupado || lienzo.abierto || paleta.abierto || pincel.S) return;
  const mio = { ficha, vacio: enBlanco(), cual, util, colores, mios, manojo: manojo.map(q => ({ ...q })) };
  await guardaManojo();
  const suyo = mio.vacio && colores === MIA;    // un lienzo en blanco con tubos elegidos tampoco se tira: tiene su cristal
  await haciendo; await paleta.guarda();
  ensayo = mio; colores = 'impresionista';
  if (!await cambia(() => nuevoCuadro('ajustado', 'cruda'), false, suyo)) { ensayo = null; colores = mio.colores; return; }
  if (!mio.vacio || suyo) Cuadro.datos.pon('actual', mio.ficha.id);
  manojo.forEach((q, i) => { Object.assign(q, pincelDe(...MANOJO[i])); dibuja(i); });
  cual = 0; elige(manojo[0].forma);
  descansa(true); calla(); callaAviso(); Guia.abre('Volver a mi lienzo');
  await hazPaleta();
}
/* sale de los pasos. que: 'salta', 'sigue' en el lienzo de prueba u 'otro' */
async function sale(que) {
  if (ocupado || lienzo.abierto || paleta.abierto || pincel.S) return;
  const mio = ensayo, pintado = !enBlanco(), queda = () => { if (pintado) di('La prueba se queda en «Mis cuadros».', 4000); };
  if (!mio) {                                   // la primera vez: todo lo que hay ya es suyo
    if (que === 'otro' && !await cambia(() => nuevoCuadro('ajustado', 'cruda'))) return;
    recuerda('guia', 'vista'); Guia.cierra(); descansa(false); botones();
    if (que === 'otro') queda();
    return;
  }
  if (que === 'sigue') Cuadro.datos.pon('actual', ficha.id);
  else if (!await cambia(async () => { if (mio.vacio) await Cuadro.datos.pon(LLAVE + mio.ficha.id, mio.ficha); await abreCuadro(mio.ficha); })) return;
  Guia.cierra(); descansa(false);
  ensayo = null;
  /* si sigue en el de prueba, se lleva su paleta */
  const de = que === 'sigue' && mio.colores === MIA ? cristalDe(mio.ficha.id) : undefined;
  if (que === 'sigue') { ({ colores, mios } = mio); duenyo = ficha.id; apuntaColores(); }
  mio.manojo.forEach((q, i) => { Object.assign(manojo[i], q); dibuja(i); });
  cual = mio.cual; elige(mio.util); botones();
  if (que !== 'sigue') queda();
  await hazPaleta({ de });
  if (de && mio.vacio && await guardaYa()) await tira(mio.ficha.id);
}
Guia.prepara({ ve: () => ({ manojo, cual, esPincel: esPincel() }), acaba: sale });

/* atajos: 1 a 9 y 0 colores, + y − grosor, B siguiente pincel del manojo, P su forma, E espátula (otra vez, la gira), C cuñas, T trapo, X enjuagar, M mojar en trementina, F foto, G grises, Q cuadrícula, S espejo, V visor, Ctrl+Z deshacer */
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); deshace(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^\d$/.test(e.key) && tubos()[(+e.key || 10) - 1];
  if (n) coge(n);
  else if (e.key === '+' || e.key === '-') { $('#ancho').value = +$('#ancho').value + (e.key === '+' ? 6 : -6); $('#ancho').oninput(); }
  else if (e.key === 't') usa('trapo');
  else if (e.key === 'x') $('#trapo').click();
  else if (e.key === 'm') $('#trementina').click();
  else if (e.key === 'g') $('#gris').click();
  else if (e.key === 'q') $('#cuadricula').click();
  else if (e.key === 's') $('#espejo').click();
  else if (e.key === 'v') $('#encuadre').click();
  else if (e.key === 'f') (Foto.foto ? $('#asa') : $('#referencia')).click();
  else if (e.key === 'b') toma(esPincel() ? (cual + 1) % manojo.length : cual);
  else if (e.key === 'p') { if (!esPincel()) toma(cual); else usa({ pincel: 'plano', plano: 'redondo', redondo: 'abanico' }[util] || 'pincel'); }
  else if (e.key === 'e') usa('espatula');
  else if (e.key === 'c') { if (!esCunya(util)) elige($('#cunya').dataset.n); else elige({ lisa: 'peine', peine: 'mellada' }[util] || 'lisa'); di(DICE[util]); }
  else if (e.key === 'Escape') { cierraCajon(); Foto.cierraVisor(); }
});

/* ---------- instalada y sin internet ---------- */
/* sw.js guarda la aplicación en el aparato. En localhost no, para ver los cambios al recargar; en 127.0.0.1 sí, para probarlo */
if ('serviceWorker' in navigator && location.hostname !== 'localhost') addEventListener('load', async () => {
  try {
    const ya = navigator.serviceWorker.controller;
    await navigator.serviceWorker.register('sw.js');
    ya?.postMessage('renueva');
  } catch {}                                    // dentro de claude.ai no se puede, y no pasa nada
});
/* ya instalada, el navegador suele aceptar no borrar los cuadros aunque falte sitio */
if (matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});

/* ---------- en marcha ---------- */
(async () => {
  if (esCunya(recuerda('cunya'))) ponCunya(recuerda('cunya'));
  luz = +(recuerda('luz') ?? 218); $('#luz').value = luz;
  const viejo = await Cuadro.datos.lee('lienzo');
  /* antes solo había un cuadro: pasa a ser el primero de la galería */
  if (viejo?.W && await Cuadro.datos.pon(LLAVE + 'lienzo', { id: 'lienzo', ...viejo, creado: Date.now(), tocado: Date.now() }) !== false) { await Cuadro.datos.pon('actual', 'lienzo'); await Cuadro.datos.borra('lienzo'); }
  const l = await todos(), actual = await Cuadro.datos.lee('actual'), f = l.find(q => q.id === actual) || l[0];
  coloresDe(f);
  if (TABLAS[recuerda('tabla')]) tabla = recuerda('tabla');
  if (viejo?.W) await Cuadro.datos.pon('vista-paleta', true);
  const usado = await traeManojo();
  await hazPaleta();
  ocupado = true;
  try { await (f ? abreCuadro(f) : nuevoCuadro('ajustado', 'cruda')); } finally { ocupado = false; }
  const ro = new ResizeObserver(encaja); ro.observe($('#sitio')); ro.observe($('#mesa'));
  /* si cambia la pantalla, la paleta se rehace a su medida */
  let tm = 0;
  addEventListener('resize', () => { cierraGlobos(); clearTimeout(tm); tm = setTimeout(() => { if (altoPaleta() !== paleta.S.H) hazPaleta(); }, 250); });
  /* la primera vez, los cinco pasos. Si se cerró la app a medias, empiezan otra vez */
  const guia = recuerda('guia');
  if (guia === 'a medias' || !guia && !f && !usado) { recuerda('guia', 'a medias'); descansa(true); Guia.abre('Empezar uno limpio'); }
  else if (!f) di('Toca un montón para coger color. Si te quedas encima, coges más.', 9000);
  avisaCopia();
  let tb = performance.now();
  (function bucle() {
    requestAnimationFrame(bucle);
    const t = performance.now(), habia = lienzo.S.gotas.length;
    if (habia && !ocupado && !lienzo.corre(Math.min(t - tb, 50))) { airea(); guardaLuego(); }
    tb = t; lienzo.S.pinta(); paleta.S.pinta();
  })();
  window.prueba = { get lienzo() { return lienzo; }, get paleta() { return paleta; }, get pincel() { return pincel; }, get ficha() { return ficha; }, get blanco() { return enBlanco(); }, get ocupado() { return ocupado; }, get manojo() { return manojo; }, get cual() { return cual; }, get util() { return util; }, get rayas() { return rayas; }, elige, toma, guardaYa };
})();
}
