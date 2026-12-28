// Escuchar, grabar y subir las guías de voz.
import { h, icon, iconBtn, sheet, field } from '../ui.js';
import { uid } from '../chordpro.js';
import { PARTES, parte } from '../videos.js';
import { corto } from '../roles.js';
import { MAX_AUDIO, formato, urlAudio, audiosDe, agregarAudio, quitarAudio } from '../audios.js';

export function reproductor(app, a) {
  const p = a.por && app.store.person(a.por);
  return h('div', { class: 'cn-audio' },
    h('small', {}, [a.titulo || `Guía de ${parte(a.parte).nombre.toLowerCase()}`, p ? `la subió ${corto(p, app.store.people())}` : ''].filter(Boolean).join(' · ')),
    h('audio', { controls: true, preload: 'none', src: urlAudio(a.path) }));
}

/** La sección de audios dentro de la hoja de ensayo de una canción. */
export function seccionAudios(app, song, { parteId, alCambiar, atras = () => {} }) {
  const { store } = app, actual = store.song(song.id) || song;
  const lista = audiosDe(actual).sort((a, b) => (b.parte === parteId) - (a.parte === parteId));
  return h('section', { class: 'cn-vid-grupo' }, h('h4', { class: 'cn-h4 cn-vid-h4' }, 'Guías de voz'),
    lista.length ? null : h('p', { class: 'cn-muted' }, 'Graba la línea de cada voz para que la ensayen en la casa.'),
    lista.map((a) => h('div', { class: 'cn-audio-fila' }, h('b', {}, parte(a.parte).nombre), reproductor(app, a), iconBtn('trash', 'Quitar audio', async () => {
      atras(true);
      const si = await app.confirm({ title: 'Quitar audio', text: 'Se quitará de esta canción para todo el equipo.', ok: 'Quitar', danger: true });
      atras(false); if (!si) return;
      const s = store.song(song.id); if (!s) return;
      quitarAudio(s, a.id); store.anotar(s, `audio:${a.id}`, 'quitó una guía de voz'); store.saveSong(s); alCambiar();
    }, 'danger'))),
    h('button', { class: 'cn-btn', onclick: () => { atras(true); if (!agregarAudioSheet(app, actual, { parteId, alCambiar, alCerrar: () => atras(false) })) atras(false); } }, icon('mic', 18), 'Grabar o subir audio'));
}

export function agregarAudioSheet(app, song, { parteId = 'soprano', alCambiar = () => {}, alCerrar = () => {} } = {}) {
  const { store } = app;
  if (!app.cloud?.subirAudio) { app.toast('Los audios necesitan la base compartida'); return; }
  if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién subió cada audio'); app.nav('/entrar'); return; }
  let listo = null, grabadora = null, flujo = null, reloj = null, cerrada = false, url = '';
  const sel = h('select', {}, PARTES.map((p) => h('option', { value: p.id, selected: p.id === (parteId === 'general' || !parteId ? 'soprano' : parteId) }, p.nombre)));
  const titulo = h('input', { maxlength: 80, placeholder: 'Ej. Segunda voz del coro', autocomplete: 'off' });
  const previa = h('div', {});
  const poner = (blob, nombre = '') => {
    const f = formato(blob.type, nombre);
    if (!f) { app.toast('Ese archivo no es un audio que sirva. Usa una grabación o un MP3'); return; }
    if (blob.size > MAX_AUDIO) { app.toast('El audio pesa más de 8 MB. Graba uno más corto'); return; }
    listo = { blob: blob.slice(0, blob.size, f.tipo), ext: f.ext };
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(listo.blob);
    previa.replaceChildren(h('audio', { controls: true, src: url }));
  };
  const soltar = () => { clearInterval(reloj); flujo?.getTracks().forEach((t) => t.stop()); flujo = null; };
  const boton = h('button', { type: 'button', class: 'cn-btn', onclick: grabar }, icon('mic', 18), 'Grabar ahora');
  async function grabar() {
    if (grabadora?.state === 'recording') { grabadora.stop(); return; }
    try { flujo = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { app.toast('Falta el permiso del micrófono. También puedes subir una grabación'); return; }
    if (cerrada) { soltar(); return; }
    app.metro?.stop?.(); app.pad?.stop?.();
    // En AAC cuando se pueda: es lo que reproducen todos los teléfonos (un WebM de Android no suena en algunos iPhone).
    const aac = 'audio/mp4;codecs=mp4a.40.2';
    const trozos = []; grabadora = new MediaRecorder(flujo, { audioBitsPerSecond: 64000, ...(MediaRecorder.isTypeSupported?.(aac) && { mimeType: aac }) });
    grabadora.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data); };
    grabadora.onstop = () => { soltar(); boton.replaceChildren(icon('mic', 18), 'Grabar de nuevo'); if (!cerrada) poner(new Blob(trozos, { type: grabadora.mimeType })); };
    grabadora.start();
    const desde = Date.now(), pintar = () => { const s = Math.round((Date.now() - desde) / 1000); boton.replaceChildren(icon('stop', 18), `Detener · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); if (s >= 300) grabadora.stop(); };
    pintar(); reloj = setInterval(pintar, 500);
  }
  const archivo = h('input', { type: 'file', accept: 'audio/*', onchange: () => { const f = archivo.files[0]; if (f) poner(f, f.name); } });
  const guardar = h('button', { class: 'cn-btn primary', onclick: async () => {
    if (grabadora?.state === 'recording') { app.toast('Primero detén la grabación'); return; }
    if (!listo) { app.toast('Graba o elige un audio'); return; }
    guardar.disabled = true; guardar.textContent = 'Subiendo…';
    try {
      const path = `${uid()}.${listo.ext}`;
      await app.cloud.subirAudio(path, listo.blob);
      const actual = store.song(song.id); if (!actual) { app.toast('Esa canción ya no existe'); s.close(); return; }
      const p = sel.value;
      agregarAudio(actual, { parte: p, path, titulo: titulo.value.trim(), por: store.settings().yo });
      store.anotar(actual, `audio:${p}:${path}`, `subió una guía de ${parte(p).nombre.toLowerCase()}`);
      store.saveSong(actual); app.sync?.schedule(0); app.toast('Audio guardado para todos'); s.close(); alCambiar();
    } catch { app.toast('No se pudo subir. Revisa la señal y prueba de nuevo'); guardar.disabled = false; guardar.textContent = 'Guardar'; }
  } }, 'Guardar');
  const s = sheet(app.root, { title: 'Guía de voz', onClose: () => { cerrada = true; if (grabadora?.state === 'recording') grabadora.stop(); soltar(); if (url) URL.revokeObjectURL(url); alCerrar(); }, content: h('div', { class: 'cn-stack' },
    h('p', { class: 'cn-muted' }, song.title || 'Sin título'), field('¿Para quién es?', sel), boton, field('O elige una grabación', archivo), previa, field('Nombre (si quieres)', titulo), guardar) });
  return s;
}
