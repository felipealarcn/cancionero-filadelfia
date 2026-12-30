const CACHE = 'cancionero-v201';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/espacio.js', 'js/pdf.js', 'js/poner-acordes.js', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'js/views/acceso.js', 'js/views/admin.js', 'css/afinador.css', 'fonts/InterTight-Regular.woff2', 'fonts/InterTight-Medium.woff2', 'fonts/InterTight-Bold.woff2', 'icons/icon-v4-192.png', 'icons/icon-v4-512.png', 'icons/ios-v4.png', 'assets/microfono.png',
  'js/index.js', 'js/roles.js', 'js/permisos.js', 'js/calendario.js', 'js/views/ayuda.js', 'js/views/privacidad.js', 'js/memoria.js', 'js/foto.js', 'js/tildes.js', 'js/views/tildes.js', 'js/views/traer.js', 'js/avisos.js', 'js/views/avisos.js', 'js/audios.js', 'js/views/audios.js', 'js/freeshow.js', 'js/sonido.js', 'js/views/sonido.js', 'js/programa.js', 'js/pendientes.js', 'js/views/programa.js', 'js/disponibilidad.js', 'js/views/disponibilidad.js', 'js/views/perfil.js', 'js/versiones.js', 'js/views/novedades.js', 'js/views/resumen.js', 'js/views/historia.js', 'js/views/persona.js', 'js/views/nueva.js', 'js/chords.js', 'js/chordpro.js', 'js/store.js', 'js/sync.js', 'js/nube.js', 'js/cuenta.js', 'js/views/cuenta.js', 'js/seed.js', 'js/ui.js', 'js/chart.js', 'js/gemelas.js', 'js/dates.js', 'js/telefono.js', 'js/audio.js', 'js/escuchar.js', 'js/partituras.js', 'js/historial.js', 'js/videos.js', 'js/duracion.js', 'js/afinador.js', 'js/views/afinador.js', 'js/views/videos.js', 'js/envivo.js', 'js/mudanza.js', 'js/instalar.js', 'js/diagramas.js', 'js/tocar-acordes.js', 'js/views/acorde.js', 'js/views/envivo.js', 'js/views/scores.js',
  'js/views/library.js', 'js/views/song.js', 'js/views/editor.js', 'js/views/setlist.js', 'js/views/settings.js', 'js/views/import.js'];
// Todo o nada: la versión nueva se baja completa y recién entonces reemplaza a la anterior. Al publicar hay que subir el número de CACHE.
const bajarTodo = () => caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))));
self.addEventListener('install', (e) => { e.waitUntil(bajarTodo().then(() => self.skipWaiting())); });
// El sitio comparte dirección con otras apps de la iglesia: solo se borra lo propio.
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('cancionero-v')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return; // miniaturas, videos y base: directo
  if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return; // al programar, siempre lo último
  // Primero lo guardado: abre al instante aunque la señal del templo sea mala.
  let reponer = null;
  const respuesta = caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).catch(() => null).then((m) => {
    if (m) return m;
    if (e.request.mode === 'navigate') reponer = bajarTodo().catch(() => {}); // otra app del mismo sitio pudo vaciar lo guardado
    return fetch(e.request);
  });
  e.respondWith(respuesta);
  e.waitUntil(respuesta.then(() => reponer, () => reponer)); // no dormirse hasta terminar de reponer
});
// Avisos al teléfono: se abre un servicio, o está la distribución del sonido (ver supabase/functions/avisar).
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* sin datos: igual hay que mostrar algo */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Ministerio de Alabanza', { body: d.texto || '', icon: 'icons/icon-v4-192.png', data: { ruta: d.ruta || '' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(/^#\/[\w/-]*$/.test(e.notification.data?.ruta || '') ? `./${e.notification.data.ruta}` : './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    return c ? c.navigate(url).then((x) => (x || c).focus()) : self.clients.openWindow(url);
  }));
});
