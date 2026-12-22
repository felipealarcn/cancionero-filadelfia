const CACHE = 'cancionero-v15';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'assets/marca.svg', 'assets/logo.svg', 'icons/icon-v2.svg', 'icons/icon-v2-192.png', 'icons/icon-v2-512.png',
  'js/index.js', 'js/chords.js', 'js/chordpro.js', 'js/store.js', 'js/sync.js', 'js/nube.js', 'js/seed.js', 'js/ui.js', 'js/chart.js', 'js/dates.js', 'js/audio.js', 'js/partituras.js', 'js/historial.js', 'js/videos.js', 'js/views/videos.js', 'js/envivo.js', 'js/diagramas.js', 'js/tocar-acordes.js', 'js/views/acorde.js', 'js/views/envivo.js', 'js/views/scores.js',
  'js/views/library.js', 'js/views/song.js', 'js/views/editor.js', 'js/views/setlist.js', 'js/views/settings.js', 'js/views/import.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'cancionero-partituras').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return; // miniaturas, videos y base: directo
  // red primero (para ver cambios), caché si no hay internet
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});
