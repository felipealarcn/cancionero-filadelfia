// Videos para ensayar: los de cada canción y la pantalla «Para ensayar» de un servicio, con reproductor.
import { h, icon, iconBtn, sheet, field, fmtDate, compartir } from '../ui.js';
import { resolveArr, knowsKey } from '../store.js';
import { ensayo, firmaEnsayo } from '../calendario.js';
import { corto, parteDeRoles } from '../roles.js';
import { KEYS_MAJOR, KEYS_MINOR, keyInfo, formatKey } from '../chords.js';
import { PARTES, parte, idYouTube, videosDe, videoPara, agregarVideo, quitarVideo, urlLista, urlBuscar, tituloDe } from '../videos.js';
import { audiosPara } from '../audios.js';
import { seccionAudios, reproductor, agregarAudioSheet } from './audios.js';

const miniatura = (vid) => h('img', { class: 'cn-vid-thumb', src: `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`, alt: '', loading: 'lazy' });
const verEnYouTube = (vid) => `https://www.youtube.com/watch?v=${vid}`;
const buscar = (song, parteId, label, cls = 'cn-btn') => h('a', { class: cls, href: urlBuscar(song, parteId), target: '_blank', rel: 'noopener' }, icon('search', 16), label);

/** Deja una hoja detrás del fondo de la que se abre encima (todas comparten la misma capa). */
const atras = (s, si) => s.box.classList.toggle('cn-vid-atras', si);

// ---------------- Videos de una canción
export function videosSheet(app, song, { parteId } = {}) {
  const { store } = app;
  const body = h('div', { class: 'cn-stack' });
  const s = sheet(app.root, { title: `Ensayar · ${song.title || 'Sin título'}`, content: body });

  async function quitar(v) {
    atras(s, true);
    const si = await app.confirm({ title: 'Quitar video', text: `«${v.titulo || 'Video de referencia'}» se quitará de esta canción para todo el equipo.`, ok: 'Quitar', danger: true });
    atras(s, false);
    const actual = store.song(song.id);
    if (!si || !actual) return;
    quitarVideo(actual, v.id);
    store.anotar(actual, `video:${v.id}`, 'quitó un video');
    store.saveSong(actual);
    draw();
  }
  function agregar() {
    atras(s, true);
    // si venían mirando una parte, se propone esa
    addVideoSheet(app, song, { parteId: parteId || 'general', onDone: draw, onClose: () => atras(s, false) });
  }

  function draw() {
    const actual = store.song(song.id) || song;
    const notation = store.settings().notation;
    const grupos = PARTES.map((p) => [p, videosDe(actual, p.id)]).filter(([, vs]) => vs.length);
    // la parte que se está mirando va primero
    grupos.sort(([a], [b]) => (b.id === parteId) - (a.id === parteId));
    body.replaceChildren(...[
      grupos.length ? null : h('p', { class: 'cn-muted' }, 'Esta canción todavía no tiene videos.'),
      ...grupos.map(([p, vs]) => h('section', { class: 'cn-vid-grupo' }, h('h4', { class: 'cn-h4 cn-vid-h4' }, p.nombre),
        vs.map((v) => h('div', { class: 'cn-vid-fila' },
          h('a', { class: 'cn-vid-enlace', href: verEnYouTube(v.vid), target: '_blank', rel: 'noopener' }, miniatura(v.vid),
            h('span', { class: 'cn-vid-info' }, h('b', {}, v.titulo || 'Video de referencia'), v.key ? h('small', {}, `Video en ${formatKey(v.key, notation)}`) : null)),
          iconBtn('trash', 'Quitar video', () => quitar(v), 'danger'))))),
      h('button', { class: 'cn-btn primary', onclick: agregar }, icon('plus', 18), 'Agregar video'),
      seccionAudios(app, song, { parteId, alCambiar: draw, atras: (si) => atras(s, si) }),
    ].filter(Boolean));
  }
  draw();
  return s;
}

// ---------------- Agregar un video
export function addVideoSheet(app, song, { parteId = 'general', onDone, onClose } = {}) {
  const { store } = app;
  const notation = store.settings().notation;
  let vid = '', pedido = 0, cargando = null, escrito = false, cerrada = false;

  const sel = h('select', { onchange: () => { link.href = urlBuscar(song, sel.value); } },
    PARTES.map((p) => h('option', { value: p.id, selected: p.id === parte(parteId).id }, p.nombre)));
  const link = h('a', { class: 'cn-btn', href: urlBuscar(song, parteId), target: '_blank', rel: 'noopener' }, icon('search', 18), 'Buscar en YouTube');
  const url = h('input', { type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'https://youtu.be/…', oninput: leer });
  const aviso = h('p', { class: 'cn-vid-error', role: 'alert' });
  const previa = h('div', { class: 'cn-vid-previa' });
  const titulo = h('input', { autocomplete: 'off', maxlength: '120', placeholder: 'Se completa solo', oninput: () => { escrito = !!titulo.value.trim(); } });
  const tonos = keyInfo(song.key)?.minor ? KEYS_MINOR : KEYS_MAJOR;
  const tono = h('select', {}, h('option', { value: '' }, 'No sé'), tonos.map((k) => h('option', { value: k }, formatKey(k, notation))));
  const guardar = h('button', { class: 'cn-btn primary', onclick: save }, 'Guardar');

  function leer() {
    const nuevo = idYouTube(url.value);
    aviso.textContent = url.value.trim() && !nuevo
      ? 'Ese enlace no es de un video de YouTube. En YouTube toca Compartir, luego «Copiar enlace», y pégalo aquí.' : '';
    if (nuevo === vid) return;
    vid = nuevo; cargando = null;
    const mio = ++pedido;
    if (!escrito) titulo.value = '';
    previa.replaceChildren(...(vid ? [miniatura(vid)] : []));
    if (!vid) return;
    cargando = tituloDe(vid);
    cargando.then((t) => { if (mio === pedido && !escrito) titulo.value = t; }); // una respuesta atrasada se descarta
  }

  const s = sheet(app.root, { title: 'Agregar video', onClose: () => { cerrada = true; onClose?.(); }, content: h('div', { class: 'cn-stack' },
    h('p', { class: 'cn-muted' }, song.title || 'Sin título'),
    field('¿Para qué parte?', sel), link,
    field('Pega el enlace del video', url), aviso, previa,
    field('Título', titulo), field('Tono del video (si lo sabes)', tono), guardar) });

  async function save() {
    if (!vid) { app.toast(url.value.trim() ? 'Ese enlace no es de un video de YouTube' : 'Primero pega el enlace del video'); url.focus(); return; }
    const elegido = vid, p = sel.value, key = tono.value;
    guardar.disabled = true;
    const nombre = titulo.value.trim() || (await cargando) || '';
    guardar.disabled = false;
    if (cerrada || elegido !== vid) return;
    const actual = store.song(song.id);
    if (!actual) { app.toast('Esa canción ya no existe'); s.close(); return; }
    if (videosDe(actual, p).some((v) => v.vid === elegido)) { app.toast(`Ese video ya está en ${parte(p).nombre}`); return; }
    agregarVideo(actual, { parte: p, vid: elegido, titulo: nombre, key });
    store.anotar(actual, `video:${p}:${elegido}`, p === 'general' ? 'agregó un video' : `agregó un video de ${parte(p).nombre.toLowerCase()}`);
    store.saveSong(actual);
    // las canciones de ejemplo no salen de este teléfono
    app.toast(actual.tags?.includes('ejemplo') ? 'Video guardado en este teléfono' : 'Video guardado para todos');
    s.close();
    onDone?.();
  }
  return s;
}

// ---------------- Para ensayar un servicio
export function ensayarView(app, setlistId) {
  const { store } = app;
  if (!store.setlist(setlistId)) return vacio(app);

  let parteId = parte(store.settings().miParte || parteDeRoles(store.yo()?.roles)).id;
  let filas = [], firmaPastillas = '', firmaLista = '', firmaEnsayado = '';
  const ensayado = h('div', { class: 'cn-stack' });

  const nombre = h('div', { class: 'cn-sub' });
  const pastillas = h('div', { class: 'cn-vid-partes', role: 'group', 'aria-label': '¿Qué parte haces?' });
  const player = h('div', { class: 'cn-vid-player' });
  const red = h('p', { class: 'cn-vid-red', role: 'status' }, 'Sin conexión: los videos necesitan internet.');
  const acciones = h('div', { class: 'cn-vid-acciones' });
  const lista = h('div', { class: 'cn-vid-lista' });
  const page = h('div', { class: 'cn-page cn-stack' }, h('div', {}, h('h4', { class: 'cn-h4 cn-vid-h4' }, '¿Qué parte haces?'), pastillas), red, player, acciones, lista, ensayado);
  const scroller = h('div', { class: 'cn-scroll' }, page);
  const view = h('div', { class: 'cn-view' },
    h('header', { class: 'cn-top' }, iconBtn('back', 'Volver al servicio', () => app.volverA(`/set/${setlistId}`)),
      h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Para ensayar'), nombre)),
    scroller);

  /** Las canciones del servicio, en orden, con el video que le toca a una parte. */
  const canciones = (l, p) => l.items.map((item) => {
    const song = store.song(item.songId);
    return song ? { item, song, toca: videoPara(song, p) } : null;
  }).filter(Boolean);
  const videosPara = (l, p) => canciones(l, p).map((c) => c.toca?.video.vid).filter(Boolean);
  const tonoServicio = (song, item) => (item.key || knowsKey(song) ? item.key || resolveArr(song, item.arrId).key || song.key : '');

  function quitarPlayer() { player.replaceChildren(); }
  function reproducir(desde) {
    if (!navigator.onLine) { app.toast('Los videos necesitan internet'); return; }
    const [primero, ...resto] = filas.slice(desde).map((f) => f.toca?.video.vid).filter(Boolean);
    if (!primero) return;
    if (app.metro?.running) app.metro.stop();
    if (app.pad?.cur) app.pad.stop();
    const q = new URLSearchParams({ playsinline: '1', rel: '0', autoplay: '1' });
    const cola = resto.length ? `playlist=${resto.join(',')}&` : '';
    // Un iframe nuevo por cada toque: cambiar el src del anterior ensucia el botón Volver.
    player.replaceChildren(h('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${primero}?${cola}${q}`, title: `Videos para ensayar: ${parte(parteId).nombre}`,
      allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
    }));
  }

  function elegir(id) {
    if (id === parteId) return;
    parteId = id;
    quitarPlayer();
    store.setSetting('miParte', id);
    draw();
  }

  function hojaCompartir(l) {
    const enviar = async (texto) => {
      await compartir(app, { title: `Para ensayar: ${l.name || 'Servicio'}`, text: texto }, 'Texto copiado: pégalo en WhatsApp');
    };
    const cabeza = [`*Para ensayar: ${l.name || 'Servicio'}*`, fmtDate(l.date)].filter(Boolean);
    const linea = (p) => `${p.nombre}: ${urlLista(videosPara(l, p.id))}`;
    const conPropio = PARTES.filter((p) => canciones(l, p.id).some((c) => c.toca?.de === p.id));
    const fila = (label, texto) => h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); enviar(texto()); } }, icon('share'), h('span', {}, label));
    const s = sheet(app.root, { title: 'Compartir', content: h('div', { class: 'cn-list' },
      videosPara(l, parteId).length ? fila(`Compartir ${parte(parteId).nombre}`, () => [...cabeza, linea(parte(parteId))].join('\n')) : null,
      conPropio.length ? fila('Compartir todas las partes', () => [...cabeza, ...conPropio.map(linea)].join('\n')) : null) });
  }

  function tarjeta(f, i, notation) {
    const { song, item, toca } = f, p = parte(parteId);
    const tono = tonoServicio(song, item), v = toca?.video, ajeno = toca && toca.de !== p.id;
    const otroTono = v?.key && tono && keyInfo(v.key) && keyInfo(tono) && keyInfo(v.key).semi !== keyInfo(tono).semi;
    const canto = !!store.settings().yo && item.lead === store.settings().yo;
    const info = [
      h('span', { class: 'cn-vid-cab' }, h('span', { class: 'cn-num' }, i + 1), h('b', {}, song.title || 'Sin título'), canto ? h('span', { class: 'cn-tag' }, icon('mic', 14), 'Cantas tú') : null, tono ? h('span', { class: 'cn-keybadge' }, formatKey(tono, notation)) : null),
      v ? h('span', { class: 'cn-vid-enlace' }, miniatura(v.vid), h('span', { class: 'cn-vid-info' }, h('span', {}, v.titulo || 'Video de referencia'))) : null,
    ];
    const agregar = (label) => h('button', { class: 'cn-btn sm', onclick: () => addVideoSheet(app, song, { parteId: p.id, onDone: draw }) }, icon('plus', 16), label);
    return h('article', { class: 'cn-card cn-vid-cancion' },
      v ? h('button', { class: 'cn-vid-tocar', 'aria-label': `Reproducir desde ${song.title}`, onclick: () => reproducir(i) }, info) : h('div', { class: 'cn-vid-tocar' }, info),
      otroTono ? h('p', { class: 'cn-vid-tono' }, `Video en ${formatKey(v.key, notation)} · ensayamos en ${formatKey(tono, notation)}`) : null,
      ajeno ? h('p', { class: 'cn-muted' }, `Sin video de ${p.nombre}: se usa ${toca.de === 'general' ? 'el General' : `el de ${parte(toca.de).nombre}`}`) : null,
      ...audiosPara(song, p.id).map((a) => reproductor(app, a)),
      v || audiosPara(song, p.id).length ? null : h('p', { class: 'cn-vid-falta' }, 'Falta video'),
      h('div', { class: 'cn-row wrap cn-vid-botones' },
        h('button', { class: 'cn-btn sm primary', onclick: () => app.nav(`/set/${setlistId}/play/${store.setlist(setlistId)?.items.findIndex((x) => x.id === item.id) || 0}`) }, icon('texto', 16), 'Ver la letra'),
        v ? h('button', { class: 'cn-btn sm', onclick: () => videosSheet(app, song, { parteId: p.id }) }, icon('list', 16), 'Ver videos') : null),
      // Cargar material es de una vez; lo de todos los días es ver la letra y escuchar.
      h('details', { class: 'cn-vid-mas' }, h('summary', {}, 'Agregar video o audio'), h('div', { class: 'cn-row wrap cn-vid-botones' },
        v ? null : [buscar(song, p.id, 'Buscar en YouTube', 'cn-btn sm'), agregar('Pegar enlace')],
        h('button', { class: 'cn-btn sm', onclick: () => agregarAudioSheet(app, song, { parteId: p.id, alCambiar: draw }) }, icon('mic', 16), 'Grabar guía'),
        ajeno ? agregar(`Agregar el de ${p.nombre}`) : null)));
  }

  /** «Ya ensayé»: queda en mi turno, y quien arma el culto ve quién llega preparado. */
  function pintarEnsayo(l) {
    const yo = store.yo(), t = yo && store.turno(l, yo.id), listos = (l.team || []).filter((x) => ensayo(l, x)).map((x) => store.person(x.pid) && corto(store.person(x.pid), store.people())).filter(Boolean);
    const firma = JSON.stringify([!!t, t && ensayo(l, t), listos, l.items.length]);
    if (firma === firmaEnsayado) return; firmaEnsayado = firma;
    ensayado.replaceChildren(...[
      t && t.status !== 'no' && l.items.length ? h('button', { class: 'cn-btn' + (ensayo(l, t) ? ' cn-listo' : ''), 'aria-pressed': String(ensayo(l, t)), onclick: () => {
        const ya = ensayo(store.setlist(setlistId), store.turno(store.setlist(setlistId), yo.id)), v = store.setlist(setlistId);
        store.anotar(v, `listo:${yo.id}`, ya ? 'quitó la marca de ensayo' : 'ya ensayó');
        store.ponerTurno(v, yo.id, { listo: ya ? '' : firmaEnsayo(v) }); app.sync?.schedule(300); draw();
      } }, icon('check', 18), ensayo(l, t) ? 'Ya ensayé' : 'Marcar que ya ensayé') : null,
      listos.length ? h('p', { class: 'cn-muted' }, `Ya ensayaron: ${listos.join(', ')}`) : null].filter(Boolean));
  }

  function draw() {
    const l = store.setlist(setlistId);
    if (!l) { view.replaceChildren(...vacio(app).childNodes); return; }
    pintarEnsayo(l);
    nombre.textContent = l.name || 'Servicio';
    red.hidden = navigator.onLine;
    const notation = store.settings().notation;
    filas = canciones(l, parteId);

    const cuentas = PARTES.map((p) => canciones(l, p.id).filter((c) => c.toca?.de === p.id).length);
    const fp = JSON.stringify([parteId, filas.length, cuentas]);
    if (fp !== firmaPastillas) {
      firmaPastillas = fp;
      const x = pastillas.scrollLeft;
      pastillas.replaceChildren(...PARTES.map((p, i) => h('button', { class: 'cn-pill' + (p.id === parteId ? ' on' : ''), 'aria-pressed': String(p.id === parteId), 'aria-label': `${p.nombre}, ${cuentas[i]} de ${filas.length} con video`, onclick: () => elegir(p.id) }, cuentas[i] ? `${p.nombre} · ${cuentas[i]}` : p.nombre)));
      pastillas.scrollLeft = x;
    }

    const fl = JSON.stringify([parteId, notation, l.items.length, filas.map((f) => [f.song.id, f.song.title, f.item.lead, tonoServicio(f.song, f.item), f.toca?.de, f.toca?.video.vid, f.toca?.video.titulo, f.toca?.video.key, audiosPara(f.song, parteId).map((a) => a.id)])]);
    if (fl === firmaLista) return;
    firmaLista = fl;
    const y = scroller.scrollTop;
    const hay = filas.some((f) => f.toca);
    acciones.hidden = !hay;
    acciones.replaceChildren(
      h('button', { class: 'cn-btn primary cn-vid-todas', disabled: !hay, onclick: () => reproducir(0) }, icon('play', 16), 'Reproducir todas'),
      h('button', { class: 'cn-btn', disabled: !hay, onclick: () => window.open(urlLista(videosPara(store.setlist(setlistId), parteId)), '_blank', 'noopener') }, icon('link', 18), 'Abrir lista en YouTube'),
      h('button', { class: 'cn-btn', disabled: !hay, onclick: () => hojaCompartir(store.setlist(setlistId)) }, icon('share', 18), 'Compartir'));
    lista.replaceChildren(...(filas.length ? filas.map((f, i) => tarjeta(f, i, notation))
      : [h('div', { class: 'cn-empty' }, h('p', {}, 'Este servicio todavía no tiene canciones.'), h('button', { class: 'cn-btn primary', onclick: () => app.nav(`/set/${setlistId}`) }, 'Ir al servicio'))]));
    scroller.scrollTop = y;
  }

  draw();
  // la pastilla elegida puede quedar fuera de la pantalla
  requestAnimationFrame(() => {
    const on = pastillas.querySelector('.on');
    if (on) pastillas.scrollLeft = on.offsetLeft - (pastillas.clientWidth - on.offsetWidth) / 2;
  });
  window.addEventListener('online', draw);
  window.addEventListener('offline', draw);
  app.onCleanup(store.on(draw));
  app.onCleanup(() => { window.removeEventListener('online', draw); window.removeEventListener('offline', draw); quitarPlayer(); });
  return view;
}

function vacio(app) {
  return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Servicio no encontrado.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver')));
}
