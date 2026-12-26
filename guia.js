/* Guia: los cinco pasos para quien empieza. Se aprende pintando: cada paso señala dónde tocar y pasa al hacerlo.
   Aquí, qué dice cada paso y cuándo está hecho. El lienzo de prueba, los pinceles y las mezclas, en app.js. */
window.Guia = (() => {
const $ = s => document.querySelector(s);
const { PIG, css } = Pintura;
const A = 'cadmio', B = 'quinacridona', CORTO = { cadmio: 'amarillo', quinacridona: 'rosa' };
const corto = n => CORTO[n] || 'color';

/* ve: lo que hay en la mano, { manojo, cual, esPincel }. acaba(que): el pintor ha elegido qué hacer al final, o ha saltado
   tubos: el último montón que ha cogido cada pincel. primero: el que se queda con el primer color */
let ve = null, acaba = null, paso = -1, tubos = [], primero = 0, mezclado = false, pend = 0;
const lleva = i => ve().manojo[i].u.carga > .03;
/* ¿el pincel lleva algo distinto de lo que salió del montón? */
const revuelto = () => {
  const { manojo, cual } = ve(), n = tubos[cual];
  if (!lleva(cual)) return false;
  const [a, b] = [manojo[cual].u.color(), PIG[n]].map(k => k && css(k).match(/\d+/g).map(Number));
  return !b || Math.hypot(...a.map((v, i) => v - b[i])) > 24;
};
/* los demás pinceles del manojo, para señalarlos */
const otros = () => [...$('#manojo').children].filter((_, i) => i !== primero);
const monton = n => [$(`#tubos [data-n=${n}]`)];
const pinceles = () => [$('#manojo')];

/* cada paso da [qué dice, qué señala]. hecho: si ya está; pinta y mezcla avisan de cada pincelada */
const PASOS = [
  { di: () => ve().esPincel ? ['Toca el amarillo. Si te quedas encima, coges más pasta.', monton(A)] : ['Toma un pincel de la fila.', pinceles()],
    hecho: () => ve().esPincel && tubos[ve().cual] === A && lleva(ve().cual) },
  { di: () => ve().esPincel && !lleva(ve().cual) ? ['Se ha acabado la pintura. Coge más del montón.', monton(A)] : ['Pinta en el lienzo. La pintura se acaba: el aro del círculo dice cuánta queda.', [$('#marco'), $('#pincel')]],
    empieza: () => { primero = ve().cual; } },
  { di: () => {
      const { cual, esPincel } = ve(), n = tubos[primero] === B ? A : B;
      return !esPincel || cual === primero ? ['Tienes cinco pinceles, uno para cada color. Toma otro, sin limpiar este.', otros()] : [`Ahora cárgalo de ${corto(n)}.`, monton(n)];
    },
    hecho: () => { const { cual, esPincel } = ve(); return esPincel && cual !== primero && tubos[cual] && tubos[cual] !== tubos[primero] && lleva(cual); } },
  { di: () => [lleva(primero) ? `Vuelve al primer pincel: sigue con su ${corto(tubos[primero])}.` : `Vuelve al primer pincel. Aunque se quede seco, guárdalo para el ${corto(tubos[primero])}.`, [$('#manojo').children[primero]]],
    hecho: () => ve().esPincel && ve().cual === primero },
  { di: () => mezclado ? ['Eso es una mezcla. Pinta con ella en el lienzo.', [$('#marco')]]
      : ['Ahora, mezcla: deja pintura en el centro de la paleta, coge otro color y júntalos ahí.', [$('#tabla')]],
    empieza: () => { mezclado = false; } }];

const activa = () => paso >= 0;
function senala(l = []) {
  for (const e of document.querySelectorAll('.senala')) e.classList.remove('senala');
  for (const e of l) e?.classList.add('senala');
}
function dibuja() {
  const g = $('#guia'), fin = paso === PASOS.length;
  g.hidden = !activa();
  if (!activa()) { senala(); return; }
  const [t, l] = fin ? ['Ya está. Un pincel para cada color, y las mezclas en la paleta. Lo demás, en «Más», «Cómo se usa».', []] : PASOS[paso].di();
  g.classList.toggle('fin', fin);
  $('#guia small').textContent = fin ? '' : `${paso + 1} de ${PASOS.length}`;
  if ($('#guia p').textContent !== t) $('#guia p').textContent = t;
  $('#guia-salta').hidden = fin; $('#guia-sigue').hidden = $('#guia-otro').hidden = !fin;
  senala(l);
}
function avanza() { paso++; PASOS[paso]?.empieza?.(); dibuja(); }
/* mira si el paso está hecho. Espera un poco, para no cambiar a mitad de una pincelada ni de un toque largo */
function revisa() {
  if (!activa() || pend) return;
  pend = setTimeout(() => {
    pend = 0;
    if (!activa() || paso === PASOS.length || ve().manojo[ve().cual].u.S) return;
    if (PASOS[paso].hecho?.()) avanza(); else dibuja();
  }, 60);
}

return {
  get activa() { return activa(); },
  get paso() { return paso; },
  prepara(o) {
    ({ ve, acaba } = o);
    $('#guia-salta').onclick = () => acaba('salta');
    $('#guia-sigue').onclick = () => acaba('sigue');
    $('#guia-otro').onclick = () => acaba('otro');
  },
  /* otro: lo que dice el botón que no sigue con el lienzo de prueba */
  abre(otro) { paso = -1; tubos = []; $('#guia-otro').textContent = otro; avanza(); },
  cierra() { paso = -1; clearTimeout(pend); pend = 0; dibuja(); },
  revisa,
  /* ha cogido de un montón */
  coge(n) { const { cual, esPincel } = ve(); if (esPincel) tubos[cual] = n; revisa(); },
  /* ha limpiado el pincel */
  enjuaga() { revisa(); },
  /* ha acabado una pincelada, que empezó con pintura. pal: en la paleta */
  trazo(pal) {
    if (!activa() || !ve().esPincel) return;
    if (paso === 4 && pal) { mezclado = revuelto(); revisa(); }
    else if (!pal && (paso === 1 || paso === 4 && mezclado)) avanza();
  }
};
})();
