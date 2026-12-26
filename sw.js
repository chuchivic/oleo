/* Para abrir Óleo sin internet: guarda la aplicación en el aparato y la sirve siempre desde ahí.
   Los cuadros no pasan por aquí; están en IndexedDB (cuadro.js).
   Un archivo nuevo de la aplicación hay que añadirlo a ARCHIVOS, o sin internet faltará. */
const CAJA = 'oleo';
const ARCHIVOS = ['./', 'estilo.css', 'pintura.js', 'hoja.js', 'cuadro.js', 'copia.js', 'foto.js', 'guia.js', 'app.js', 'app.webmanifest',
  'letra/alegreya-sans-500.woff2', 'letra/alegreya-sans-700.woff2', 'icono/pintado-192.png', 'icono/pintado-512.png', 'icono/pintado-recortable-512.png', 'icono/pintado-apple-180.png'];

/* o se baja todo o no se toca nada: así no se mezclan versiones ni se guarda la página de entrada del alojamiento en lugar de la app */
const baja = async () => {
  const l = await Promise.all(ARCHIVOS.map(async n => {
    const r = await fetch(n, { cache: 'no-cache' });
    if (!r.ok || r.redirected || n !== './' && /text\/html/.test(r.headers.get('content-type'))) throw new Error(n);
    return [n, new Response(await r.blob(), { headers: { 'content-type': r.headers.get('content-type') } })];
  }));
  const c = await caches.open(CAJA);
  await Promise.all(l.map(([n, r]) => c.put(n, r)));
};

addEventListener('install', e => { skipWaiting(); e.waitUntil(baja()); });
/* la página lo pide cuando ya ha cargado: lo nuevo se ve la próxima vez que se abre */
addEventListener('message', e => { if (e.data === 'renueva') e.waitUntil(baja().catch(() => {})); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url), raiz = new URL('./', location);
  if (e.request.method !== 'GET' || !u.href.startsWith(raiz.href)) return;
  const n = u.pathname.slice(raiz.pathname.length);
  const guardado = n === '' || n === 'index.html' ? './' : ARCHIVOS.includes(n) && n;
  if (guardado) e.respondWith(caches.open(CAJA).then(c => c.match(guardado)).then(r => r || fetch(e.request)));
});
