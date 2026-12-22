const CACHE = 'cancionero-v16';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'assets/marca.svg', 'assets/logo.svg', 'icons/icon-v2.svg', 'icons/icon-v2-192.png', 'icons/icon-v2-512.png',
  'js/index.js', 'js/chords.js', 'js/chordpro.js', 'js/store.js', 'js/sync.js', 'js/nube.js', 'js/seed.js', 'js/ui.js', 'js/chart.js', 'js/dates.js', 'js/audio.js', 'js/partituras.js', 'js/historial.js', 'js/videos.js', 'js/duracion.js', 'js/afinador.js', 'js/views/afinador.js', 'js/views/videos.js', 'js/envivo.js', 'js/diagramas.js', 'js/tocar-acordes.js', 'js/views/acorde.js', 'js/views/envivo.js', 'js/views/scores.js',
  'js/views/library.js', 'js/views/song.js', 'js/views/editor.js', 'js/views/setlist.js', 'js/views/settings.js', 'js/views/import.js'];
// Todo o nada: la versión nueva se baja completa y recién entonces reemplaza a la anterior. Al publicar hay que subir el número de CACHE.
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'cancionero-partituras').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return; // miniaturas, videos y base: directo
  if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return; // al programar, siempre lo último
  // Primero lo guardado: abre al instante aunque la señal del templo sea mala.
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then((m) => m || fetch(e.request)));
});
