import { h, icon, iconBtn, conNombre, sheet, field, norm, despierta } from '../ui.js';
import { uid } from '../chordpro.js';
import { INSTRUMENTOS, EXT, MAX_BYTES, preparar, guardarLocal, obtener, esDeMiRol, delCulto } from '../partituras.js';
import { formatKey } from '../chords.js';
import { resolveArr, knowsKey } from '../store.js';
import { localISO } from '../dates.js';
import { esperando } from './library.js';

// Las partituras viven dentro de su canción: se sale hacia ella.
const salirDe = (app, songId) => app.nav(app.store.song(songId) ? `/song/${songId}` : '/');

const instrumentos = (actual) => h('select', {}, (!actual || INSTRUMENTOS.includes(actual) ? INSTRUMENTOS : [actual, ...INSTRUMENTOS]).map((i) => h('option', { value: i, selected: i === actual }, i)));
const canciones = (store, songId) => h('select', {}, h('option', { value: '' }, 'Elige la canción'),
  [...store.songs()].sort((a, b) => a.title.localeCompare(b.title, 'es')).map((s) => h('option', { value: s.id, selected: s.id === songId }, s.title || 'Sin título')));

/** Corrige los datos de una partitura ya subida; el archivo es el mismo. */
function editScoreSheet(app, id, onDone) {
  const { store } = app, sc = store.score(id); if (!sc) return;
  const title = h('input', { autocomplete: 'off', value: sc.title }), inst = instrumentos(sc.instrument), songSel = canciones(store, sc.songId);
  const s = sheet(app.root, { title: 'Editar partitura', content: h('div', { class: 'cn-stack' },
    field('Título', title), field('Instrumento', inst), field('Canción', songSel, 'La partitura se ve al abrir esa canción'),
    h('div', { class: 'cn-row cn-mitades' },
      !app.manda() ? null : h('button', { class: 'cn-btn danger', onclick: async () => {
        if (!(await app.confirm({ title: 'Eliminar partitura', text: `«${sc.title}» desaparecerá para todo el equipo.`, ok: 'Eliminar', danger: true }))) return;
        s.close();
        // La canción guarda quién la quitó (y si se arrepintió).
        const anota = (q) => { const c = store.song(sc.songId); if (c) { store.anotar(c, `partitura:${id}`, `${q} (${sc.instrument})`); store.saveSong(c); } };
        const volver = store.borrarConVuelta('score', id); anota('quitó una partitura'); salirDe(app, sc.songId);
        setTimeout(() => app.toast(`Eliminaste «${sc.title}»`, { texto: 'Deshacer', fn: () => { volver(); anota('volvió a poner una partitura'); } }), 50);
      } }, 'Eliminar'),
      h('button', { class: 'cn-btn primary', onclick: () => {
        if (!title.value.trim()) { app.toast('Ponle un título'); return; }
        if (!songSel.value) { app.toast('Elige la canción'); return; }
        const v = store.score(id); if (!v) { s.close(); app.toast('Esta partitura ya no está'); return; }
        store.saveScore({ ...v, title: title.value.trim(), instrument: inst.value, songId: songSel.value }); s.close(); onDone();
      } }, 'Guardar'))) });
}

export function addScoreSheet(app, { songId = '', instrumento = '' }) {
  const { store } = app;
  if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién subió cada partitura'); app.nav('/entrar'); return; }
  const linked = store.song(songId);
  const title = h('input', { placeholder: 'Ej. Noche de Paz', autocomplete: 'off', value: linked?.title || '' });
  const inst = instrumentos();
  const miInst = INSTRUMENTOS.find((i) => esDeMiRol(i, store.yo()?.roles)); if (instrumento || miInst) inst.value = instrumento || miInst;
  const songSel = canciones(store, songId);
  const file = h('input', { type: 'file', accept: 'application/pdf,image/jpeg,image/png', onchange: () => {
    const f = file.files[0];
    if (f && !title.value) title.value = f.name.replace(/\.[^.]+$/, '');
    const same = store.songs().find((s) => norm(s.title) === norm(title.value));
    if (same && !songSel.value) songSel.value = same.id;
  } });
  const btn = h('button', { class: 'cn-btn primary', onclick: save }, 'Guardar');
  const s = sheet(app.root, { title: 'Agregar partitura', content: h('div', { class: 'cn-stack' },
    field('Archivo', file, 'PDF o foto, hasta 5 MB. Lo ve tu equipo.'),
    field('Título', title), field('Instrumento', inst), field('Canción', songSel, 'La partitura se ve al abrir esa canción'), btn) });

  async function save() {
    const f = file.files[0];
    if (!f) { app.toast('Elige primero el archivo'); return; }
    if (!title.value.trim()) { app.toast('Ponle un título'); return; }
    if (!songSel.value) { app.toast('Elige la canción: ahí se va a ver'); return; }
    if (!app.cloud) { app.toast('Esta copia no tiene base compartida'); return; }
    btn.disabled = true; btn.textContent = 'Subiendo…';
    try {
      const blob = await preparar(f);
      if (!EXT[blob.type]) { app.toast('Solo PDF, JPG o PNG'); return; }
      if (blob.size > MAX_BYTES) { app.toast('El archivo pesa más de 5 MB'); return; }
      const id = uid(), path = `${id}-${Date.now().toString(36)}.${EXT[blob.type]}`;
      await app.cloud.subirArchivo(path, blob);
      await guardarLocal(path, blob).catch(() => {});
      store.saveScore({ id, title: title.value.trim(), instrument: inst.value, songId: songSel.value, path, ...(store.settings().yo ? { por: store.settings().yo } : {}) });
      const cancion = store.song(songSel.value); // queda en la historia de la canción
      if (cancion) { store.anotar(cancion, `partitura:${id}`, `agregó una partitura (${inst.value})`); store.saveSong(cancion); }
      s.close(); app.toast('Partitura guardada');
    } catch (e) {
      console.warn('No se pudo subir la partitura', e);
      app.toast('No se pudo subir. Revisa la conexión.');
    } finally { btn.disabled = false; btn.textContent = 'Guardar'; }
  }
}

export function scoreView(app, id) {
  const { store } = app;
  const sc = store.score(id);
  if (!sc) return esperando(app, 'Bajando la partitura…') || h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Partitura no encontrada.', h('button', { class: 'cn-btn', onclick: () => app.nav('/') }, 'Ver canciones')));
  const host = h('div', { class: 'cn-scorehost' }, h('p', { class: 'cn-muted' }, 'Cargando…'));
  const scroller = h('div', { class: 'cn-scroll cn-scorescroll' }, host);
  let url = null, gone = false, lock = null;

  // Si es del próximo culto: en qué tono va y cuál sigue, sin salir a buscarla.
  const prox = store.setlists().filter((l) => l.date >= localISO()).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))[0];
  const cola = delCulto(prox, store.scores(), store.yo()?.roles).lista, pos = cola.findIndex((x) => x.id === id);
  const item = prox?.items.find((i) => i.songId === sc.songId), cancion = item && store.song(sc.songId);
  const tono = cancion && (item.key || (knowsKey(cancion) ? resolveArr(cancion, item.arrId).key || cancion.key : ''));
  const bajada = () => [store.score(id)?.instrument, tono ? `Se toca en ${formatKey(tono, store.settings().notation)}` : ''].filter(Boolean).join(' · ');
  const titulo = h('div', { class: 'cn-title' }, sc.title), sub = h('div', { class: 'cn-sub' }, bajada());
  const paso = (d) => { const x = cola[pos + d]; if (x) app.reemplazar(`/score/${x.id}`); };
  const pie = pos >= 0 && cola.length > 1 ? h('nav', { class: 'cn-scorenav', 'aria-label': `Partituras de ${prox.name || 'este culto'}` },
    h('button', { class: 'cn-btn sm', disabled: pos === 0, onclick: () => paso(-1) }, icon('back', 16), 'Anterior'), h('span', {}, `${pos + 1} de ${cola.length}`),
    h('button', { class: 'cn-btn sm primary', disabled: pos === cola.length - 1, onclick: () => paso(1) }, 'Siguiente', icon('chevR', 16))) : null;
  const cancionDe = store.song(sc.songId);
  const vistas = cancionDe ? h('div', { class: 'cn-vistas cn-vistas-part', role: 'group', 'aria-label': 'Ver letra o partitura' },
    h('button', { class: 'cn-pill', onclick: () => (app.anterior === `/song/${sc.songId}` || /^\/set\/[^/]+\/play/.test(app.anterior || '') ? history.back() : app.reemplazar(`/song/${sc.songId}`)) }, 'Letra'),
    store.scoresOf(sc.songId).map((p) => h('button', { class: 'cn-pill cn-scoretag' + (p.id === id ? ' on' : ''), 'aria-pressed': String(p.id === id), onclick: () => { if (p.id !== id) app.reemplazar(`/score/${p.id}`); } }, icon('book', 15), `Partitura de ${p.instrument.toLowerCase()}`))) : null;
  const top = h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (history.length > 1 ? history.back() : salirDe(app, sc.songId))),
    h('div', { class: 'cn-titlewrap' }, titulo, sub),
    conNombre(iconBtn('search', 'Acercar o alejar', (e) => { const z = host.classList.toggle('zoom'); e.currentTarget.querySelector('small').textContent = z ? 'Alejar' : 'Acercar'; }), 'Acercar'),
    iconBtn('edit', 'Editar partitura', () => editScoreSheet(app, id, () => { const v = store.score(id); titulo.textContent = v.title; sub.textContent = bajada(); })));

  const cargar = () => obtener(sc.path, app.cloud).then((blob) => {
    if (gone) return;
    url = URL.createObjectURL(blob);
    const isPdf = blob.type === 'application/pdf';
    const open = h('a', { class: 'cn-btn', href: url, target: '_blank', rel: 'noopener' }, 'Abrir PDF completo');
    // Safari (iPhone) dibuja la primera página de un PDF como imagen; los demás navegadores usan el botón.
    const img = h('img', { class: 'cn-scoreimg', alt: `Partitura: ${sc.title}`, onerror: () => { img.remove(); if (isPdf) host.prepend(h('p', { class: 'cn-muted' }, 'Toca el botón para ver el PDF.')); } });
    img.src = url;
    host.innerHTML = '';
    host.append(img);
    if (isPdf) host.append(open);
  }).catch(() => {
    if (gone) return;
    host.replaceChildren(h('p', { class: 'cn-muted' }, 'No pude cargarla. La primera vez se necesita internet.'),
      h('button', { class: 'cn-btn', onclick: () => { host.replaceChildren(h('p', { class: 'cn-muted' }, 'Cargando…')); cargar(); } }, 'Reintentar'));
  });
  cargar();

  // Pedal bluetooth o teclado: pasa la partitura sin soltar el instrumento.
  const pedal = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || app.root.querySelector('.cn-sheet') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || (e.key === ' ' && e.target.closest?.('button, a'))) return;
    const d = ['PageDown', 'ArrowDown', 'ArrowRight', ' '].includes(e.key) ? 1 : ['PageUp', 'ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    // Al llegar al final, el mismo pedal pasa a la partitura que sigue en el culto (y arriba, a la anterior).
    const final = d > 0 ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4 : scroller.scrollTop <= 4;
    if (final && pie && !e.repeat && cola[pos + d]) { paso(d); return; }
    scroller.scrollBy({ top: d * scroller.clientHeight * 0.85, behavior: 'smooth' });
  };
  document.addEventListener('keydown', pedal);
  despierta(app);
  app.onCleanup(() => { gone = true; document.removeEventListener('keydown', pedal); if (url) URL.revokeObjectURL(url); });
  return h('div', { class: 'cn-view' }, ...[top, vistas, scroller, pie].filter(Boolean));
}
