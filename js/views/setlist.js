import { direccion } from '../mudanza.js';
import { h, icon, iconBtn, sheet, field, segmented, debounce, fmtDate, compartir, calza, cuantos, borrar } from '../ui.js';
import { alTerminarBajada, bajando, brandHeader, esperando, fechaGrande, primeraBajada } from './library.js';
import { resolveArr, encodeShare, knowsKey, marcarDato, quitarItems } from '../store.js';
import { delCulto, sinPartitura } from '../partituras.js';
import { addScoreSheet } from './scores.js';
import { botonAvisar } from './avisos.js';
import { archivo } from '../freeshow.js';
import { momentos, orden, quien, mios as miParte, copiarDe, texto as textoPrograma } from '../programa.js';
import { nombreLugar, texto as textoSonido } from '../sonido.js';
import { puede, porDisponibilidad, marcarRespuesta } from '../disponibilidad.js';
import { tiraDomingos } from './disponibilidad.js';
import { nombreCargo } from '../cuenta.js';
import { CASA, ancla, nombreDe as nombreEspacio } from '../espacio.js';
import { personSheet, miTurno, textoLibre, reemplazoSheet, avatar, ESTADO, alCalendario } from './persona.js';
import { ensayo } from '../calendario.js';
import { enLista, corto, puestos, unirPuestos } from '../roles.js';
import { puedeArmar } from '../permisos.js';
import { liveSheet, liveLabel } from './envivo.js';
import { usoDeCanciones, haceCuanto, proximoDe, equipoAnterior, tonosPorVoz, puestosLibres, tieneAcordes, turnosDe, buscarEnLetra, convocado } from '../historial.js';
import { uid } from '../chordpro.js';
import { durTexto } from '../duracion.js';
import { domingoLibre, localISO, proximaIgual } from '../dates.js';
import { telWhatsApp } from '../telefono.js';
import { filaNovedad, nombreDe } from './novedades.js';
import { anotaciones, cuando } from '../memoria.js';
import { KEYS_MAJOR, KEYS_MINOR, keyInfo, formatKey } from '../chords.js';
import { buildChart, renderChart } from '../chart.js';


const todayISO = () => localISO();
const fechaCorta = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
const porNombre = (l) => [...l].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'));

const itemKey = (song, item) => item.key || resolveArr(song, item.arrId).key || song.key;

/** Tono para mostrar, o '' si nadie lo ha definido todavía. */
const itemKeyText = (song, item, n) => (item.key || knowsKey(song) ? formatKey(itemKey(song, item), n) : '');
const isLink = (u) => /^https?:\/\//i.test(u || '');

/** Dirección que abre este servicio en cualquier teléfono (solo si la base compartida está activa). */
const enlaceServicio = (app, l, antes = '') => (app.sync ? `${antes}${direccion()}${ancla(app.espacio)}/set/${l.id}` : '');

export function setlistText(app, l) {
  const n = app.store.settings().notation;
  const lines = [`*${l.name || 'Servicio'}*`, [fmtDate(l.date), l.time, l.place].filter(Boolean).join(' · ')];
  l.items.forEach((it, i) => { const s = app.store.song(it.songId); if (s) { const k = itemKeyText(s, it, n); const voz = app.store.person(it.lead) && corto(app.store.person(it.lead), app.store.people()); lines.push(`${i + 1}. ${s.title || 'Sin título'}${k ? ` — ${k}` : ''}${voz ? ` · canta ${voz}` : ''}${it.note ? ` (${it.note})` : ''}`); if (isLink(s.link)) lines.push(`   ${s.link}`); } });
  if (l.notes) lines.push('', l.notes);
  const enlace = enlaceServicio(app, l); if (enlace) lines.push('', enlace);
  return lines.filter((x, i) => x || i > 1).join('\n');
}

/** Todo el culto en un mensaje: la lista y, si están, el programa y el sonido. */
function textoCompleto(app, l) {
  const { store } = app, nombre = (pid) => (store.person(pid) ? corto(store.person(pid), store.people()) : '');
  const sinTitulo = (t) => t.split('\n').slice(2).join('\n');
  return [setlistText(app, l),
    momentos(l).length ? `*Programa*\n${sinTitulo(textoPrograma(l, nombre, (it) => store.song(it.songId)?.title || 'Sin título'))}` : '',
    l.sonido?.length ? `*Sonido y púlpito*\n${sinTitulo(textoSonido(l, (x) => nombre(x.pid) || x.nombre || ''))}` : ''].filter(Boolean).join('\n\n');
}

const shareText = (app, text, title) => compartir(app, { title, text }, 'Texto copiado');

/** El próximo domingo libre, con la hora y el lugar del último culto dominical. */
function dominical(store) {
  const antes = store.setlists().filter((x) => x.date && x.name === 'Culto dominical' && (x.time || x.place)).sort((a, b) => b.date.localeCompare(a.date))[0];
  return { name: 'Culto dominical', date: domingoLibre(store.setlists().map((x) => x.date)), time: antes?.time || '10:00', place: antes?.place || '' };
}

// ---------------- Lista de servicios
export function setlistsView(app) {
  const { store } = app;
  const list = h('div', { class: 'cn-list' });
  const domingos = h('div', { class: 'cn-domingos-host' });
  let todos = false;
  // Con el tiempo los anteriores son muchos: se buscan por nombre, fecha o por una canción que se cantó.
  const q = h('input', { type: 'search', placeholder: 'Buscar culto, fecha o canción', 'aria-label': 'Buscar en los servicios', oninput: () => draw() });
  const caja = h('div', { class: 'cn-searchbox cn-buscaserv' }, icon('search', 18), q);
  function draw() {
    const t = todayISO(), busca = q.value.trim(), yo = store.settings().yo;
    caja.hidden = store.setlists().filter((l) => l.date < t).length < 6;
    domingos.replaceChildren(...[tiraDomingos(app)].filter(Boolean));
    const all = store.setlists().filter((l) => !busca || calza([l.name, l.date, fmtDate(l.date), l.place, ...l.items.map((x) => store.song(x.songId)?.title)].join(' '), busca));
    const up = all.filter((l) => l.date >= t).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    const past = all.filter((l) => l.date < t).sort((a, b) => b.date.localeCompare(a.date));
    list.innerHTML = '';
    if (!all.length && primeraBajada(app)) { list.append(bajando('Bajando los servicios…')); return; }
    if (!all.length && busca) { list.append(h('p', { class: 'cn-muted cn-nada' }, `Ningún servicio con «${busca}».`)); return; }
    if (!all.length) { list.append(h('div', { class: 'cn-empty' }, icon('cal', 40), h('h3', {}, 'Aún no hay servicios'), h('p', {}, 'Arma la lista del próximo culto, elige el tono de cada canción y convoca a tu equipo.'), app.manda() ? h('button', { class: 'cn-btn primary', onclick: create }, 'Nuevo servicio') : null)); return; }
    const row = (l) => {
      const team = (l.team || []).filter(convocado), yes = team.filter((x) => x.status === 'yes').length;
      // Lo mío a la vista, sin tener que abrir el culto.
      const mio = yo ? store.turno(l, yo) : null, pasado = l.date < t;
      const yoVoy = !mio || (app.espacio !== CASA && mio.status === 'yes' && !mio.role) ? '' : mio.status === 'no' ? (pasado ? '' : 'No puedes') : mio.status === 'yes' ? `${pasado ? 'Serviste' : 'Vas'}${mio.role ? ` en ${mio.role}` : ''}` : pasado ? '' : `${mio.role ? `Te toca ${mio.role}` : 'Estás convocado'} · falta responder`;
      return h('a', { class: 'cn-songrow', href: `#/set/${l.id}`, onclick: (e) => { e.preventDefault(); app.nav(`/set/${l.id}`); } },
        fechaGrande(l.date), h('div', { class: 'cn-songinfo' }, h('b', {}, l.name || 'Servicio'), h('small', {}, [fmtDate(l.date).split(',')[0], l.time, l.items.length ? cuantos(l.items.length, 'canción', 'canciones') : 'sin canciones'].filter(Boolean).join(' · ')), team.length && app.espacio === CASA ? h('small', {}, l.date < todayISO() ? `${yes === 1 ? 'Sirvió' : 'Sirvieron'} ${yes}` : `Van ${yes} de ${team.length}`) : null, yoVoy ? h('small', { class: 'cn-mio' + (mio.status === 'pending' ? ' falta' : '') }, yoVoy) : null), icon('chevR', 18));
    };
    if (up.length) list.append(h('h4', { class: 'cn-h4' }, 'Próximos'), ...up.map(row));
    if (past.length) list.append(h('h4', { class: 'cn-h4' }, 'Anteriores'), ...(todos || busca ? past : past.slice(0, 8)).map(row));
    if (past.length > 8 && !todos && !busca) list.append(h('button', { class: 'cn-btn cn-texto', onclick: () => { todos = true; draw(); } }, `Ver los ${past.length} anteriores`));
  }
  function create() {
    const l = store.newSetlist(dominical(store));
    store.anotar(l, 'creado', 'creó el servicio');
    app.servicioNuevo = l.id; app.nav(`/set/${l.id}`);
  }
  const view = h('div', { class: 'cn-view' }, brandHeader('Servicios', 'Listas de canciones y equipo', app.manda() ? iconBtn('plus', 'Nuevo servicio', create) : null), h('div', { class: 'cn-scroll' }, domingos, caja, list));
  draw(); app.onCleanup(store.on(draw)); alTerminarBajada(app, draw);
  return view;
}

// ---------------- Añadir canciones a un servicio
export function addToSetlistSheet(app, songId) {
  const { store } = app;
  const body = h('div', { class: 'cn-list' });
  const s = sheet(app.root, { title: 'Añadir a un servicio', content: body });
  const draw = () => {
    body.innerHTML = '';
    // Solo los que vienen, el más cercano primero; a uno que ya pasó se le agrega desde el mismo servicio.
    const hoy = localISO(), ls = store.setlists().filter((l) => l.date >= hoy && puedeArmar(app, l)).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    ls.forEach((l) => body.append(h('button', { class: 'cn-rowbtn', onclick: () => { l.items.push({ id: uid(), songId, arrId: '', key: '', capo: null, note: '' }); anotarSumadas(store, l, [songId]); store.saveSetlist(l); app.toast(`Añadida a «${l.name}»`); s.close(); } }, icon('cal'), h('div', {}, h('b', {}, l.name || 'Servicio'), h('small', {}, [fmtDate(l.date), l.items.some((x) => x.songId === songId) ? 'ya la tiene' : ''].filter(Boolean).join(' · '))))));
    if (!app.manda()) { if (!ls.length) body.append(h('p', { class: 'cn-muted' }, 'Las canciones de un culto las pone quien lo dirige o un líder.')); return; }
    body.append(h('button', { class: 'cn-rowbtn', onclick: () => { const l = store.newSetlist(dominical(store)); l.items.push({ id: uid(), songId, arrId: '', key: '', capo: null, note: '' }); store.anotar(l, 'creado', 'creó el servicio'); store.saveSetlist(l); s.close(); app.nav(`/set/${l.id}`); } }, icon('plus'), h('b', {}, 'Crear servicio nuevo')));
  };
  draw();
}

/** «agregó «Sublime gracia»» o «agregó 3 canciones». Cada tanda queda aparte. */
function anotarSumadas(store, l, ids) {
  const t = ids.length === 1 ? `«${store.song(ids[0])?.title || 'Sin título'}»` : `${ids.length} canciones`;
  store.anotar(l, `mas:${[...ids].sort().join()}`, `agregó ${t}`);
}

function pickSongsSheet(app, l, onDone) {
  const { store } = app; const chosen = new Set(); const uso = usoDeCanciones(store.setlists(), localISO());
  let orden = 'az';
  const ultima = (s) => uso.get(s.id)?.ultima || '';
  const comparar = (a, b) => (orden === 'rato' ? ultima(a).localeCompare(ultima(b)) : orden === 'mas' ? (uso.get(b.id)?.veces || 0) - (uso.get(a.id)?.veces || 0) : 0) || a.title.localeCompare(b.title, 'es');
  const q = h('input', { type: 'search', placeholder: 'Buscar título o letra', 'aria-label': 'Buscar', oninput: draw });
  const list = h('div', { class: 'cn-list pick' }), ya = new Set(l.items.map((x) => x.songId));
  const listo = h('button', { class: 'cn-btn primary', onclick: () => { [...chosen].forEach((id) => l.items.push({ id: uid(), songId: id, arrId: '', key: '', capo: null, note: '' })); anotarSumadas(store, l, [...chosen]); store.saveSetlist(l); sh.close(); onDone(); } });
  function draw() {
    listo.disabled = !chosen.size;
    listo.textContent = !chosen.size ? 'Elige canciones' : chosen.size === 1 ? 'Agregar 1 canción' : `Agregar ${chosen.size} canciones`;
    list.innerHTML = '';
    const t = q.value.trim();
    store.songs().filter((s) => !t || calza(`${s.title} ${s.artist} ${(s.tags || []).join(' ')}`, t) || buscarEnLetra(s, t)).sort(comparar).forEach((s) => {
      const on = chosen.has(s.id);
      const linea = t && !calza(s.title, t) ? buscarEnLetra(s, t) : '';
      list.append(h('button', { class: 'cn-rowbtn' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-id': s.id, onclick: () => { on ? chosen.delete(s.id) : chosen.add(s.id); draw(); [...list.children].find((x) => x.dataset.id === s.id)?.focus({ preventScroll: true }); } },
        h('div', {}, h('b', {}, s.title || 'Sin título'), h('small', {}, [ya.has(s.id) ? 'Ya está en este servicio' : '', s.artist, knowsKey(s) ? formatKey(s.key, store.settings().notation) : '', uso.has(s.id) ? `cantada ${haceCuanto(uso.get(s.id).ultima, localISO())}` : 'sin usar aún'].filter(Boolean).join(' · ')), linea ? h('small', {}, `«${linea}»`) : null), on ? icon('check') : null));
    });
    if (!list.children.length) list.append(h('p', { class: 'cn-muted' }, t ? `Nada con «${q.value.trim()}». Revisa cómo está escrito o agrégala en la pestaña Canciones.` : 'No hay canciones. Agrégalas en la pestaña Canciones.'));
  }
  const sh = sheet(app.root, { title: 'Agregar canciones', wide: true, content: h('div', { class: 'cn-stack' }, q, segmented([['az', 'A–Z'], ['rato', 'Hace rato'], ['mas', 'Más cantadas']], orden, (v) => { orden = v; draw(); }), list, h('div', { class: 'cn-pie' }, listo)) });
  draw();
}

function editItemSheet(app, l, it, onDone) {
  const { store } = app; const song = store.song(it.songId); if (!song) return;
  const n = store.settings().notation; const minor = keyInfo(song.key)?.minor; const keys = minor ? KEYS_MINOR : KEYS_MAJOR;
  const body = h('div', { class: 'cn-stack' });
  const nombre = (pid) => (store.person(pid) ? corto(store.person(pid), store.people()) : '');
  const ponerTono = (k) => {
    if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién cambió el tono'); app.nav('/entrar'); return; }
    it.key = k; it.keyAt = Date.now(); store.anotar(l, `tono:${it.id}`, `puso «${song.title || 'Sin título'}» en ${formatKey(k, n)}`); store.saveSetlist(l); app.sync?.schedule(0); render();
  };
  /** «Último cambio de tono: Ana, ayer» */
  const quienPuso = () => { const e = anotaciones(l).filter((x) => x.k === `tono:${it.id}` && store.person(x.p)).pop(); return e ? h('p', { class: 'cn-muted' }, `Último cambio de tono: ${nombreDe(store, e.p)}, ${cuando(e.a)}.`) : null; };
  /** Primero los que sirven en este culto. */
  function quienCanta() {
    const van = (l.team || []).filter((t) => t.status !== 'no').map((t) => store.person(t.pid)).filter(Boolean), ids = new Set(van.map((p) => p.id));
    const resto = porNombre(store.people()).filter((p) => !ids.has(p.id));
    if (!van.length && !resto.length) return null;
    const op = (p) => h('option', { value: p.id, selected: it.lead === p.id }, store.turno(l, p.id)?.status === 'no' ? `${p.name} (no puede)` : p.name);
    return field('Quién la canta', h('select', { onchange: (e) => { it.lead = e.target.value; it.leadAt = Date.now(); if (it.lead) store.anotar(l, `canta:${it.id}`, `puso a ${store.person(it.lead)?.name || 'alguien'} a cantar «${song.title || 'Sin título'}»`); store.saveSetlist(l); if (!ponerSuTono()) render(); } },
      h('option', { value: '' }, 'Sin definir'), van.length ? h('optgroup', { label: 'En este culto' }, van.map(op)) : null, resto.length ? h('optgroup', { label: 'Resto del equipo' }, resto.map(op)) : null));
  }
  /** Si nadie ha elegido el tono, va el que usó esa persona la última vez. Se puede cambiar abajo. */
  function ponerSuTono() {
    if (!it.lead || it.key) return false;
    const suyo = tonosPorVoz(store.setlists().filter((x) => x.id !== l.id), song.id).find((v) => v.pid === it.lead);
    const actual = resolveArr(song, it.arrId).key || song.key;
    if (!suyo?.key || keyInfo(suyo.key)?.semi === keyInfo(actual)?.semi) return false;
    app.toast(`Quedó en ${formatKey(suyo.key, n)}, como la ${it.lead === store.settings().yo ? 'cantaste' : `cantó ${nombre(it.lead)}`}`); ponerTono(suyo.key); return true;
  }
  /** Lo que se recuerda: en qué tono la cantó cada uno. Un toque lo pone. */
  function memoriaTono() {
    const voces = tonosPorVoz(store.setlists().filter((x) => x.id !== l.id), song.id).filter((v) => store.person(v.pid)).sort((a, b) => (b.pid === it.lead) - (a.pid === it.lead)).slice(0, 4);
    if (!voces.length) return null;
    return h('div', { class: 'cn-chips wrap' }, voces.map((v) => h('button', { class: 'cn-pill', onclick: () => ponerTono(v.key) }, `${nombre(v.pid)} la cantó en ${formatKey(v.key, n)}`)));
  }
  const render = () => {
    body.innerHTML = '';
    const arr = resolveArr(song, it.arrId); const cur = it.key || arr.key || song.key;
    body.append(...[
      song.arrangements.length > 1 ? field('Versión', h('select', { onchange: (e) => { it.arrId = e.target.value; it.key = ''; it.keyAt = Date.now(); store.saveSetlist(l); render(); } }, song.arrangements.map((a) => h('option', { value: a.id, selected: a.id === arr.id }, a.name)))) : null,
      quienCanta(),
      h('div', {}, h('b', {}, 'Tono en este servicio (para todos)'), memoriaTono(), h('div', { class: 'cn-keygrid' }, keys.map((k) => h('button', { class: 'cn-key' + (keyInfo(k).semi === keyInfo(cur).semi ? ' on' : ''), onclick: () => ponerTono(k) }, formatKey(k, n))))),
      quienPuso(),
      isLink(song.link) ? h('a', { class: 'cn-btn', href: song.link, target: '_blank', rel: 'noopener' }, icon('play', 18), 'Escuchar para ensayar') : null,
      field('Cejilla sugerida', h('select', { onchange: (e) => { it.capo = +e.target.value; it.capoAt = Date.now(); store.saveSetlist(l); } }, Array.from({ length: 8 }, (_, i) => h('option', { value: i, selected: i === (it.capo ?? arr.capo ?? 0) }, i || 'Sin')))),
      field('Nota para este servicio', h('input', { value: it.note || '', placeholder: 'Ej. Entra Ana en el 2.º verso', oninput: (e) => { it.note = e.target.value; it.noteAt = Date.now(); store.saveSetlist(l); } }))].filter(Boolean));
  };
  render();
  sheet(app.root, { title: song.title, content: body, onClose: onDone });
}

// ---------------- Detalle del servicio
export function setlistView(app, id) {
  const { store } = app; const l = store.setlist(id);
  if (!l) return esperando(app, 'Bajando el servicio…') || h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Servicio no encontrado.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver')));
  const n = () => store.settings().notation;
  const body = h('div', { class: 'cn-scroll' });
  const luego = debounce(() => { if (store.setlist(l.id)) store.saveSetlist(l); }, 350); // si lo borraron, no lo revive
  const save = () => { store.tocar(l); luego(); };
  const CAMPO = { name: 'el nombre', date: 'la fecha', time: 'la hora', place: 'el lugar', notes: 'las notas' };
  const dato = (campo) => { marcarDato(l, campo); store.anotar(l, `dato:${campo}`, `cambió ${CAMPO[campo]}`); save(); };
  // Recién creado y sin tocar: puede ser un «+» sin querer, o alguien que aparta la fecha. Se pregunta al salir.
  if (app.servicioNuevo === l.id) {
    const ficha = () => JSON.stringify([l.name, l.date, l.time, l.place, l.notes, l.items.length, l.team?.length || 0]), inicial = ficha();
    app.servicioNuevo = '';
    app.onCleanup(() => {
      if (ficha() !== inicial || !store.setlist(l.id)) return;
      setTimeout(() => app.toast(`Quedó un servicio vacío el ${fechaCorta(l.date)}`, { texto: 'Quitar', fn: () => { if (store.setlist(l.id) && ficha() === inicial) store.descartarSetlist(l.id); } }), 50);
    });
  }
  let actividad = false;
  let abiertos = false, editando = false; // las flechas y la ✕ solo aparecen al editar la lista
  const titleEl = h('div', { class: 'cn-title' });

  const subEl = h('div', { class: 'cn-sub' });
  function draw() {
    titleEl.textContent = l.name || 'Servicio'; subEl.textContent = fmtDate(l.date);
    body.innerHTML = '';
    const page = h('div', { class: 'cn-page cn-stack' });
    const datos = [
      field('Nombre', h('input', { value: l.name, oninput: (e) => { l.name = e.target.value; titleEl.textContent = l.name || 'Servicio'; dato('name'); } })),
      h('div', { class: 'cn-grid2' }, field('Fecha', h('input', { type: 'date', value: l.date, onchange: (e) => { l.date = e.target.value; subEl.textContent = fmtDate(l.date); dato('date'); } })), field('Hora', h('input', { type: 'time', value: l.time || '', onchange: (e) => { l.time = e.target.value; dato('time'); } }))),
      field('Lugar', h('input', { value: l.place || '', placeholder: 'Templo', oninput: (e) => { l.place = e.target.value; dato('place'); } })),
      field('Notas', h('textarea', { rows: 2, value: l.notes || '', placeholder: 'Ensayo a las 9:00, tema del culto…', oninput: (e) => { l.notes = e.target.value; dato('notes'); } }))];
    // Con canciones ya elegidas, los datos se pliegan: lo primero que se busca es la lista.
    if (l.items.length) {
      const resumen = h('small', { class: 'cn-wraptext' });
      const resumir = () => { resumen.textContent = [l.time, l.place, l.notes].filter(Boolean).join(' · ') || 'Nombre, fecha, lugar y notas'; };
      resumir();
      page.append(h('details', { class: 'cn-card cn-datos', open: abiertos, ontoggle: (e) => { abiertos = e.target.open; resumir(); } },
        h('summary', {}, h('span', {}, h('b', {}, 'Datos del servicio'), resumen), icon('edit', 18)),
        h('div', { class: 'cn-stack' }, datos)));
    } else page.append(h('div', { class: 'cn-card cn-stack' }, datos));

    // La lista y los tonos: quien dirige este culto o un líder. Uno que ya pasó, solo un líder.
    const cerrado = !puedeArmar(app, l);
    const songs = h('div', { class: 'cn-card cn-canciones' + (editando ? ' editando' : '') }, h('div', { class: 'cn-row between' }, h('h3', {}, 'Canciones'),
      l.items.length ? h('div', { class: 'cn-row' }, liveBtn(), h('button', { class: 'cn-btn primary sm', onclick: () => app.nav(`/set/${l.id}/play/${Math.max(0, l.items.findIndex((x) => store.song(x.songId)))}`) }, icon('play', 16), 'Tocar el culto')) : null));
    if (!l.items.length) songs.append(h('p', { class: 'cn-muted' }, 'Aún no hay canciones en este servicio.'));
    // Quien iba a cantar y avisó que no puede: hay que verlo antes del domingo.
    const sinVoz = (it) => l.date >= todayISO() && !!store.person(it.lead) && store.turno(l, it.lead)?.status === 'no';
    // A quien lleva el ritmo, la velocidad y el compás de cada una.
    const pulso = (store.yo()?.roles || []).some((r) => /bater|percu/i.test(r));
    l.items.forEach((it, i) => {
      const s = store.song(it.songId);
      if (!s) {
        songs.append(h('div', { class: 'cn-itemrow' }, h('span', { class: 'cn-num' }, i + 1), h('span', { class: 'cn-itemmain cn-muted' }, 'Esta canción no está en este teléfono'),
          cerrado ? null : iconBtn('x', 'Quitar', () => { quitarItems(l, (x) => x === it); store.saveSetlist(l); draw(); })));
        return;
      }
      const arr = resolveArr(s, it.arrId);
      songs.append(h('div', { class: 'cn-itemrow' }, h('span', { class: 'cn-num' }, i + 1),
        h('button', { class: 'cn-itemmain', onclick: () => app.nav(`/set/${l.id}/play/${i}`) }, h('b', {}, s.title || 'Sin título'), h('small', {}, [store.person(it.lead) ? (it.lead === store.settings().yo ? 'Cantas tú' : `Canta ${corto(store.person(it.lead), store.people())}`) : '', s.arrangements.length > 1 ? arr.name : '', pulso && (arr.bpm || s.bpm) ? `♩ ${arr.bpm || s.bpm}${s.time ? ` · ${s.time}` : ''}` : '', it.note].filter(Boolean).join(' · ')), sinVoz(it) ? h('small', { class: 'cn-sinvoz' }, `${corto(store.person(it.lead), store.people())} avisó que no puede`) : null, tieneAcordes(s) ? null : h('small', { class: 'cn-sinvoz' }, 'Todavía sin acordes')),
        h('button', { class: 'cn-keybadge btn' + (itemKeyText(s, it, n()) ? '' : ' none'), 'aria-label': 'Cambiar tono', disabled: cerrado, onclick: () => editItemSheet(app, l, it, draw) }, itemKeyText(s, it, n()) || 'Tono'),
        iconBtn('up', 'Subir', () => mv(i, -1)), iconBtn('down', 'Bajar', () => mv(i, 1)), iconBtn('x', 'Quitar', () => {
          quitarItems(l, (x) => x === it); store.anotar(l, `menos:${it.id}`, `quitó «${s.title || 'Sin título'}»`); store.saveSetlist(l); draw();
          app.toast(`Quitaste «${s.title || 'Sin título'}»`, { texto: 'Deshacer', fn: () => {
            const v = store.setlist(l.id); if (!v) return;
            const nid = uid(), cej = store.settings().cejillas || {};
            v.items.splice(Math.min(i, v.items.length), 0, { ...it, id: nid });
            if (it.id in cej) store.setSetting('cejillas', { ...cej, [nid]: cej[it.id] });
            v.orderAt = Date.now(); store.anotar(v, `menos:${it.id}`, `volvió a poner «${s.title || 'Sin título'}»`); store.saveSetlist(v); if (body.isConnected) draw();
          } });
        })));
    });
    if (cerrado) editando = false;
    else songs.append(h('div', { class: 'cn-row cn-pielista' }, h('button', { class: 'cn-btn' + (l.items.length ? '' : ' primary'), onclick: () => pickSongsSheet(app, l, draw) }, icon('plus', 18), l.items.length ? 'Agregar' : 'Agregar canciones'),
      l.items.length ? h('button', { class: 'cn-btn cn-editlista', 'aria-pressed': String(editando), onclick: () => { editando = !editando; draw(); body.querySelector('.cn-editlista')?.focus({ preventScroll: true }); } }, editando ? 'Listo' : 'Ordenar o quitar') : null));
    // Cuánto dura la música, con las canciones que tienen la duración anotada.
    const cs = l.items.map((x) => store.song(x.songId)).filter(Boolean), con = cs.filter((x) => x.dur > 0);
    if (con.length) songs.append(h('p', { class: 'cn-muted' }, `Duración: ${durTexto(con.reduce((a, x) => a + x.dur, 0))}${con.length < cs.length ? ` (falta anotarla en ${cs.length - con.length})` : ''}`));
    page.append(songs);
    const partes = delCulto(l, store.scores(), store.yo()?.roles);
    if (partes.lista.length) page.append(h('button', { class: 'cn-rowbtn', onclick: () => app.nav(`/score/${partes.lista[0].id}`) }, icon('book'), h('div', {}, h('b', {}, partes.mias ? 'Mis partituras' : 'Partituras'), h('small', { class: 'cn-wraptext' }, partes.lista.map((p) => `${p.title} (${p.instrument})`).join(' · '))), icon('chevR', 18)));
    // Para que nadie llegue el domingo sin su partitura: se sube desde aquí mismo.
    if (!(l.date && l.date < localISO())) for (const x of sinPartitura(l, store.scores(), store.people())) {
      const cuales = x.faltan.map((id) => store.song(id)).filter(Boolean);
      if (cuales.length) page.append(h('div', { class: 'cn-sinpart' }, h('p', { class: 'cn-faltan' }, `Falta partitura de ${x.instrumento.toLowerCase()}:`),
        h('div', { class: 'cn-row wrap' }, cuales.map((s) => h('button', { class: 'cn-btn sm', onclick: () => addScoreSheet(app, { songId: s.id, instrumento: x.instrumento }) }, icon('plus', 14), s.title || 'Sin título')))));
    }
    if (l.items.length) page.append(h('button', { class: 'cn-rowbtn', onclick: () => app.nav(`/set/${l.id}/ensayar`) }, icon('play'), h('div', {}, h('b', {}, 'Para ensayar'), h('small', { class: 'cn-wraptext' }, 'Los videos de estas canciones para voces e instrumentos')), icon('chevR', 18)));

    const toca = miParte(l, store.settings().yo), armado = momentos(l).length;
    page.append(h('button', { class: 'cn-rowbtn', onclick: () => app.nav(`/set/${l.id}/programa`) }, icon('texto'), h('div', {}, h('b', {}, 'Programa del culto'), h('small', { class: 'cn-wraptext' }, toca.length ? `Te toca: ${toca.map((m) => m.que).join(', ')}` : armado ? momentos(l).map((m) => m.que).join(' · ') : 'Bienvenida, lectura, ofrenda, prédica… y quién hace cada cosa')), icon('chevR', 18)));

    const mio = (l.sonido || []).find((x) => x.pid && x.pid === store.settings().yo);
    page.append(h('button', { class: 'cn-rowbtn', onclick: () => app.nav(`/set/${l.id}/sonido`) }, icon('live'), h('div', {}, h('b', {}, 'Púlpito y sonido'), h('small', { class: 'cn-wraptext' }, mio ? `Te toca el canal ${mio.canal || '?'} · ${nombreLugar(mio.lugar).toLowerCase()}` : l.sonido?.length ? `${l.sonido.length} conexiones armadas` : 'Dónde va cada uno y en qué canal se conecta')), icon('chevR', 18)));

    if (l.items.length) page.append(h('button', { class: 'cn-rowbtn', onclick: () => paraPantallas() }, icon('download'), h('div', {}, h('b', {}, 'Letras para la pantalla'), h('small', { class: 'cn-wraptext' }, pantallasViejas() ? 'Cambió la letra o el orden desde tu última descarga' : 'Archivo sin acordes para FreeShow, el programa que proyecta')), icon('chevR', 18)));

    const team = h('div', { class: 'cn-card cn-stack' }, h('div', { class: 'cn-row between' }, h('h3', {}, 'Equipo'), app.espacio === CASA ? h('button', { class: 'cn-btn sm', onclick: () => addMember() }, icon('plus', 16), 'Agregar') : null));
    if (app.espacio !== CASA) team.append(h('p', { class: 'cn-muted' }, 'Todos están en todos los servicios.'));
    l.team ||= [];
    if (!l.team.length && app.espacio === CASA) team.append(h('p', { class: 'cn-muted' }, 'Agrega a los músicos de este servicio y marca quién confirmó.'));
    l.team.forEach((t) => {
      const p = store.person(t.pid); if (!p) return;
      const st = t.status || 'pending';
      team.append(h('button', { class: 'cn-rowbtn cn-miembro', onclick: () => turnoSheet(p) }, avatar(p),
        h('div', {}, h('b', {}, p.name), h('small', {}, [t.role || enLista(p.roles), l.date >= todayISO() && st !== 'no' && puede(p, l.date) === 'no' ? 'marcó que no puede ese día' : '', ensayo(l, t) ? '✓ ensayó' : ''].filter(Boolean).join(' · '))), app.espacio === CASA ? h('span', { class: `cn-estado ${st}` }, ESTADO[st]) : null));
    });
    const sinResponder = l.date >= todayISO() ? l.team.filter((t) => (t.status || 'pending') === 'pending' && store.person(t.pid)).map((t) => corto(store.person(t.pid), store.people())) : [];
    if (app.espacio === CASA && l.team.length && l.date >= todayISO()) team.append(h('div', { class: 'cn-row wrap' }, h('button', { class: 'cn-btn', onclick: () => shareText(app, convocatoria(), 'Convocatoria') }, icon('share', 18), 'Compartir convocatoria'),
      sinResponder.length && sinResponder.length < l.team.length ? h('button', { class: 'cn-btn', onclick: () => shareText(app, recordatorio(sinResponder), 'Recordatorio') }, icon('bell', 18), 'Recordar a quienes faltan') : null,
      h('small', { class: 'cn-muted' }, 'Cada uno puede confirmar desde su teléfono.')));
    const faltan = app.espacio === CASA && l.date >= todayISO() ? puestosLibres(store.setlists(), l) : [];
    for (const x of faltan) team.append(h('button', { class: 'cn-aviso-nov cn-falta', onclick: () => reemplazoSheet(app, l, x.rol, () => { if (body.isConnected) draw(); }) }, icon('users', 18), h('span', {}, h('b', {}, textoLibre(store, x)), h('small', {}, 'Ver quién más puede')), icon('chevR', 18)));
    if (app.espacio === CASA && l.date >= todayISO() && app.cuenta?.sesion()) team.append(botonAvisar(app, l.id, 'servicio'));
    page.append(team);
    const hechos = anotaciones(l);
    if (hechos.length) page.append(h('details', { class: 'cn-card cn-datos cn-actividad', open: actividad, ontoggle: (e) => { actividad = e.target.open; } },
      h('summary', {}, h('span', {}, h('b', {}, 'Lo que ha pasado'), h('small', {}, `${hechos.length === 1 ? '1 cambio' : `${hechos.length} cambios`} en este servicio`)), icon('down', 18)),
      !cerradoPara() && l.date >= todayISO() ? h('button', { class: 'cn-btn', onclick: () => shareText(app, avisoCambios(), 'Cambios') }, icon('share', 18), 'Avisar los cambios') : null,
      h('div', { class: 'cn-list' }, [...hechos].reverse().map((e) => filaNovedad(app, e, { sinLugar: true })))));
    traerNumeros();
    if (l.date >= todayISO() || store.turno(l, store.yo()?.id)) page.prepend(miTurno(app, l, { alCambiar: draw }));
    body.append(page);
  }
  function cerradoPara() { return !puedeArmar(app, l); }
  /** Para el grupo: lo que cambió en los últimos dos días y cómo quedó la lista. */
  function avisoCambios() {
    const n = store.settings().notation, desde = Date.now() - 2 * 86400000;
    const lineas = anotaciones(l).filter((e) => e.a >= desde && !/^(turno|programa|sonido|creado)/.test(e.k)).slice(-8)
      .map((e) => `• ${store.person(e.p) ? corto(store.person(e.p), store.people()) : 'Alguien'} ${e.q}`);
    return [`*Cambios en ${l.name || 'el servicio'}* · ${fmtDate(l.date)}`, ...(lineas.length ? ['', ...lineas] : []), '', 'Así queda la lista:',
      ...l.items.map((it, i) => { const s = store.song(it.songId); if (!s) return ''; const k = itemKeyText(s, it, n); return `${i + 1}. ${s.title || 'Sin título'}${k ? ` (${k})` : ''}`; }).filter(Boolean)].join('\n');
  }
  function liveBtn() {
    const b = h('button', { class: 'cn-btn sm', onclick: () => liveSheet(app, l) });
    paintLive(b); return b;
  }
  function paintLive(b) {
    const s = app.live.setId === l.id ? liveLabel(app.live) : { text: 'En vivo', on: false };
    b.className = 'cn-btn sm cn-livebtn' + (s.on ? ' live' : '') + (s.warn ? ' warn' : ''); b.innerHTML = ''; b.append(icon('live', 16), s.text);
  }
  app.onCleanup(app.live.on(() => { const b = body.querySelector('.cn-livebtn'); if (b) paintLive(b); }));
  function mv(i, d) { const j = i + d; if (j < 0 || j >= l.items.length) return; [l.items[i], l.items[j]] = [l.items[j], l.items[i]]; l.orderAt = Date.now(); store.anotar(l, 'orden', 'ordenó las canciones'); store.saveSetlist(l); draw(); }

  // Los números de quienes sirven aquí: solo llegan con una cuenta aceptada, y no se guardan en el teléfono.
  let numeros = {}, pedidos = '';
  function traerNumeros() {
    const quienes = l.team.map((t) => t.pid).sort().join();
    if (!app.cuenta?.sesion() || !quienes || quienes === pedidos) return; pedidos = quienes;
    app.cuenta.numeros(l.id).then(async (r) => {
      numeros = r || {};
      if (!app.manda()) return;
      for (const { pid } of l.team) {
        const n = telWhatsApp(store.person(pid)?.phone);
        if (n && !numeros[pid] && await app.cuenta.anotarNumero(pid, n).catch(() => false)) numeros[pid] = n;
      }
    }, () => { pedidos = ''; });
  }
  /** El turno de una persona: en qué sirve, si puede, y cómo avisarle. */
  function turnoSheet(p) {
    traerNumeros();
    const t = () => store.turno(l, p.id); if (!t()) return;
    const poner = (c) => {
      store.ponerTurno(l, p.id, c);
      if (app.espacio === CASA && p.id === store.settings().yo) marcarRespuesta(store, p.id, l, c.status, localISO());
      draw();
    };
    // Si va o no va lo dice cada persona, o un líder. Quién dirige lo pone un líder.
    const suyo = p.id === store.settings().yo || app.manda();
    const roles = [...new Set([...puestos(t().role), ...(p.roles || []), 'Dirección'])].filter((r) => r !== 'Dirección' || app.manda() || puestos(t().role).includes(r));
    const s = sheet(app.root, { title: p.name, content: h('div', { class: 'cn-stack' },
      app.espacio !== CASA ? null : suyo ? segmented(Object.entries(ESTADO), t().status || 'pending', (v) => poner({ status: v })) : h('p', { class: 'cn-muted' }, `${ESTADO[t().status || 'pending']}. Lo cambia ${corto(p, store.people())} o un líder.`),
      h('div', {}, h('b', {}, 'En este servicio'), h('div', { class: 'cn-chips wrap' }, roles.map((r) => h('button', { type: 'button', class: 'cn-pill' + (puestos(t().role).includes(r) ? ' on' : ''), 'aria-pressed': String(puestos(t().role).includes(r)), onclick: (e) => {
        const antes = puestos(t().role), va = !antes.includes(r);
        poner({ role: unirPuestos(va ? [...antes, r] : antes.filter((x) => x !== r)) });
        e.currentTarget.classList.toggle('on', va); e.currentTarget.setAttribute('aria-pressed', String(va));
      } }, r)))),
      h('div', { class: 'cn-list' },
        h('button', { class: 'cn-rowbtn', onclick: () => wa(p, t()) }, icon('wa'), h('span', {}, 'Convocar por WhatsApp')),
        app.cuenta && !app.cuenta.sesion() ? h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); app.nav('/ingresar'); } }, icon('user'), h('div', {}, h('b', {}, 'Entrar a mi cuenta'), h('small', { class: 'cn-wraptext' }, 'Así se abre directo su chat'))) : null,
        h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); app.nav(`/persona/${p.id}`); } }, icon('user'), h('span', {}, 'Ver su ficha y sus turnos')),
        app.espacio !== CASA || !suyo ? null : h('button', { class: 'cn-rowbtn danger', onclick: () => {
          const antes = { ...t() }; s.close(); store.quitarTurno(l, p.id); draw();
          app.toast(`Quitaste a ${p.name}`, { texto: 'Deshacer', fn: () => {
            const v = store.setlist(l.id); if (!v || !store.person(p.id) || store.turno(v, p.id)) return;
            store.ponerTurno(v, p.id, { role: antes.role, status: antes.status, ...(antes.listo && { listo: antes.listo }) }); if (body.isConnected) draw();
          } });
        } }, icon('x'), h('span', {}, 'Quitar de este servicio')))) });
  }
  // Quién canta cada una: en el mensaje a una persona, las suyas se marcan como «cantas tú».
  const voz = (it, p) => { const v = store.person(it.lead); return !v ? '' : p?.id === v.id ? ' · cantas tú' : ` · canta ${corto(v, store.people())}`; };
  /** En el mensaje al grupo: quién va en qué. */
  const quienes = () => { const v = l.team.filter((t) => t.status !== 'no' && store.person(t.pid)); return v.length ? `\n\nEquipo:\n${v.map((t) => `• ${corto(store.person(t.pid), store.people())}${t.role ? `: ${t.role}` : ''}`).join('\n')}` : ''; };
  function convocatoria(p, t) {
    const when = [fmtDate(l.date), l.time && `a las ${l.time}`, l.place && `en ${l.place}`].filter(Boolean).join(' ');
    const hi = p ? `Hola ${p.name.split(' ')[0]}, ` : 'Hola equipo, ';
    const role = t?.role || p?.roles?.[0];
    return `${hi}${p ? 'te' : 'los'} convoco para *${l.name}* ${when}${role ? ` como ${role}` : ''}.\n\nCanciones:\n${l.items.map((it, i) => { const s = store.song(it.songId); return s ? `${i + 1}. ${s.title || 'Sin título'}${itemKeyText(s, it, n()) ? ` (${itemKeyText(s, it, n())})` : ''}${voz(it, p)}` : ''; }).filter(Boolean).join('\n')}${p ? '' : quienes()}\n\n${enlaceServicio(app, l) ? `Confirma aquí (también están los tonos y videos):\n${enlaceServicio(app, l)}` : '¿Puedes? Responde «Sí» o «No» a este mensaje.'}`;
  }
  /** Para el grupo: solo quienes todavía no responden, por su nombre. */
  function recordatorio(faltan) {
    const enlace = enlaceServicio(app, l);
    return [`*${l.name || 'Servicio'}* · ${[fmtDate(l.date), l.time].filter(Boolean).join(' · ')}`, '',
      `Falta que ${faltan.length === 1 ? 'confirme' : 'confirmen'}: ${faltan.join(', ')}.`,
      enlace ? `Se responde aquí:\n${enlace}` : 'Respondan «Sí» o «No» a este mensaje.'].join('\n');
  }
  function wa(p, t) {
    const phone = telWhatsApp(p.phone) || numeros[p.id] || ''; // sin número, WhatsApp pregunta a quién mandarlo
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(convocatoria(p, t))}`;
    window.open(url, '_blank', 'noopener');
  }
  function addMember() {
    const antes = equipoAnterior(store.setlists(), l), elegidos = new Set(), lista = h('div', { class: 'cn-list pick' });
    const sumar = (gente) => { gente.forEach((p) => { if (!store.turno(l, p.id)) store.ponerTurno(l, p.id, { role: antes?.team.find((t) => t.pid === p.id)?.role || p.roles?.[0] || '', status: 'pending' }); }); draw(); };
    const libres = () => porDisponibilidad(porNombre(store.people()).filter((p) => !l.team.some((t) => t.pid === p.id)), l.date);
    const nuevo = () => { const van = [...elegidos]; s.close(); personSheet(app, null, (p) => sumar([...store.people().filter((x) => van.includes(x.id)), p])); };
    if (!libres().length) { personSheet(app, null, (p) => sumar([p])); return; }
    const listo = h('button', { class: 'cn-btn primary', onclick: () => { s.close(); sumar(libres().filter((p) => elegidos.has(p.id))); } });
    const ultimaVez = (pid) => { const u = turnosDe(store.setlists(), pid, localISO()).hechos[0]; return u ? `sirvió ${haceCuanto(u.l.date)}` : ''; };
    // El equipo se repite mucho: se puede partir del servicio anterior.
    const mismos = antes ? libres().filter((p) => antes.team.some((t) => t.pid === p.id && convocado(t))) : [];
    const pintar = () => {
      listo.disabled = !elegidos.size;
      listo.textContent = elegidos.size ? `Agregar ${cuantos(elegidos.size, 'músico', 'músicos')}` : 'Elige músicos';
      const foco = document.activeElement?.dataset?.id; lista.innerHTML = '';
      libres().forEach((p) => { const on = elegidos.has(p.id); lista.append(h('button', { class: 'cn-rowbtn' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-id': p.id, onclick: () => { on ? elegidos.delete(p.id) : elegidos.add(p.id); pintar(); } }, h('div', {}, h('b', {}, p.name), h('small', {}, [puede(p, l.date) === 'si' ? 'Puede ese día' : puede(p, l.date) === 'no' ? 'No puede ese día' : '', enLista(p.roles), ultimaVez(p.id)].filter(Boolean).join(' · '))), on ? icon('check', 18) : null)); });
      if (foco) [...lista.children].find((x) => x.dataset.id === foco)?.focus({ preventScroll: true });
    };
    const s = sheet(app.root, { title: 'Agregar músicos', content: h('div', { class: 'cn-stack' },
      h('div', { class: 'cn-row wrap' },
        porDisponibilidad(libres(), l.date).some((p) => puede(p, l.date) === 'si') ? h('button', { class: 'cn-btn sm', onclick: () => { libres().filter((p) => puede(p, l.date) === 'si').forEach((p) => elegidos.add(p.id)); pintar(); } }, 'Los que pueden') : null,
        mismos.length ? h('button', { class: 'cn-btn sm', onclick: () => { mismos.forEach((p) => elegidos.add(p.id)); pintar(); } }, `Los del ${fechaCorta(antes.date)}`) : null,
        h('button', { class: 'cn-btn sm', onclick: nuevo }, icon('plus', 16), 'Nuevo músico')),
      lista, h('div', { class: 'cn-pie' }, listo)) });
    pintar();
  }

  /** Lo que saldría en pantalla: letras y orden. */
  const huellaPantallas = () => { const t = JSON.stringify(l.items.map((it) => { const s = store.song(it.songId); return s && [s.title, resolveArr(s, it.arrId).order.map((o) => o.s), s.sections.map((x) => x.text.replace(/\[[^\]]*\]/g, ''))]; })); let h_ = 0; for (let i = 0; i < t.length; i++) h_ = (h_ * 31 + t.charCodeAt(i)) | 0; return String(h_); };
  const pantallasViejas = () => { try { const v = localStorage.getItem(`cancionero.pantallas.${l.id}`); return !!v && v !== huellaPantallas(); } catch { return false; } };
  /** El proyecto de FreeShow con las canciones en orden, para abrirlo en el computador de la iglesia. */
  async function paraPantallas() {
    // Las canciones y, entre ellas, los momentos del programa en su orden.
    const canciones = orden(l).map((x) => {
      if (x.m) return { momento: x.m.que, detalle: x.m.detalle || '' };
      const song = store.song(x.it.songId); return song && { song, arr: resolveArr(song, x.it.arrId) };
    }).filter(Boolean);
    try { localStorage.setItem(`cancionero.pantallas.${l.id}`, huellaPantallas()); } catch { /* sin espacio: no se avisa */ }
    const hecho = new Date(), dos = (x) => String(x).padStart(2, '0');
    const nombre = `${l.name || 'Culto'} ${l.date || ''} (hecho ${dos(hecho.getDate())}-${dos(hecho.getMonth() + 1)} ${dos(hecho.getHours())}.${dos(hecho.getMinutes())})`.trim(), limpio = nombre.replace(/[^\p{L}\p{N} .-]+/gu, '').slice(0, 80) || 'Culto';
    const f = new File([archivo(nombre, canciones)], `${limpio}.project`, { type: 'application/zip' });
    // En el teléfono se manda por AirDrop o WhatsApp; en el computador se descarga.
    try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: nombre }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    const a = h('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    app.toast('Descargado. En FreeShow: Archivo → Importar → Proyecto de FreeShow');
  }

  const menu = () => {
    const s = sheet(app.root, { title: l.name, content: h('div', { class: 'cn-list' },
      row('share', 'Compartir lista (texto)', () => shareText(app, setlistText(app, l), l.name)),
      momentos(l).length || l.sonido?.length ? row('share', 'Compartir todo: lista, programa y sonido', () => shareText(app, textoCompleto(app, l), l.name)) : null,
      row('link', 'Compartir enlace con las canciones', async () => { const code = await encodeShare(store.exportSetlist(l.id)); const url = direccion() + '#/import/' + code; await compartir(app, { title: l.name, url }, 'Enlace copiado'); }),
      row('print', 'Imprimir o guardar PDF', () => printSet(app, l)),
      l.date >= todayISO() ? row('cal', 'Agregar a mi calendario', () => alCalendario(app, l)) : null,
      !app.manda() ? null : row('copy', 'Duplicar servicio', () => { const c = JSON.parse(JSON.stringify(l)); c.id = uid(); delete c.quitados; delete c.sonido; delete c.sonidoAt; if (c.programa) { c.programa = copiarDe(c); c.programaAt = Date.now(); } c.name += ' (copia)'; const cej = { ...(store.settings().cejillas || {}) }; c.items.forEach((x) => { const viejo = x.id; x.id = uid(); if (viejo in cej) cej[x.id] = cej[viejo]; }); store.setSetting('cejillas', cej); c.team = c.team.filter(convocado); c.team.forEach((t) => { t.status = 'pending'; delete t.listo; }); c.createdAt = Date.now(); c.date = proximaIgual(l.date); c.log = []; store.anotar(c, 'creado', 'copió el servicio'); store.saveSetlist(c); app.nav(`/set/${c.id}`); if (c.date !== l.date) app.toast(`Copia con fecha ${fmtDate(c.date)}`); }),
      !app.manda() ? null : row('trash', 'Eliminar servicio', async () => { if (await app.confirm({ title: 'Eliminar servicio', text: `Se eliminará «${l.name || 'Servicio'}» del ${fmtDate(l.date)} para todo el equipo.`, ok: 'Eliminar', danger: true })) borrar(app, 'setlist', l.id, l.name || 'Servicio', '/sets'); }, true)) });
    function row(ic, label, fn, danger) { return h('button', { class: 'cn-rowbtn' + (danger ? ' danger' : ''), onclick: () => { s.close(); fn(); } }, icon(ic), h('span', {}, label)); }
  };
  app.onCleanup(store.onRemote((claves) => {
    if (!store.setlist(l.id)) { app.toast('Alguien eliminó este servicio'); app.nav('/sets'); return; }
    if (![...claves].some((k) => k === `setlist:${l.id}` || k.startsWith('song:'))) return;
    const y = body.scrollTop; draw(); body.scrollTop = y;
  }));
  const view = h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Servicios', () => app.volverA('/sets')), h('div', { class: 'cn-titlewrap' }, titleEl, subEl), iconBtn('more', 'Más opciones', menu)), body);
  draw();
  return view;
}

/** l: un servicio, o { name, sub, sola, items } para imprimir una canción suelta (el nombre va arriba, junto al logo). */
export function printSet(app, l) {
  const { store } = app; const n = store.settings().notation;
  document.querySelectorAll('.cn-print').forEach((x) => x.remove());
  const box = h('div', { class: 'cn-print' }, h('div', { class: 'cn-print-head' }, h('img', { src: new URL('../../icons/icon-v4-192.png', import.meta.url).href, height: 34, alt: 'Ministerio de Alabanza' }), h('div', {}, h('h1', {}, l.name), h('p', {}, l.sola ? l.sub : [fmtDate(l.date), l.time, l.place].filter(Boolean).join(' · ')))));
  if (!l.sola && momentos(l).length) box.append(h('ol', { class: 'cn-print-prog' }, orden(l).map((x) => h('li', {}, x.it ? `♪ ${store.song(x.it.songId)?.title || 'Sin título'}` : [x.m.que, quien(x.m, (pid) => store.person(pid)?.name), x.m.detalle].filter(Boolean).join(' · ')))));
  l.items.forEach((it) => {
    const s = store.song(it.songId); if (!s) return; const arr = resolveArr(s, it.arrId);
    const chart = buildChart(s, arr, { key: itemKey(s, it), capo: it.capo ?? arr.capo, notation: n, repeats: store.settings().repeats });
    box.append(h('article', { class: 'cn-print-song' }, l.sola ? null : h('h2', {}, s.title || 'Sin título', h('small', {}, `${itemKeyText(s, it, n) ? ` · ${itemKeyText(s, it, n)}` : ''}${chart.capo ? ` · cejilla ${chart.capo}` : ''}${store.person(it.lead) ? ` · canta ${corto(store.person(it.lead), store.people())}` : ''}`)), it.note ? h('p', { class: 'cn-muted' }, it.note) : null, renderChart(chart, { showChords: true })));
  });
  document.body.append(box); document.documentElement.classList.add('cn-printing');
  const done = () => { box.remove(); document.documentElement.classList.remove('cn-printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => window.print(), 50);
}

// ---------------- Equipo
export function teamView(app) {
  const { store } = app, page = h('div', { class: 'cn-page' }); let rol = '', piden = [];
  app.lideres ||= app.cuenta?.lideres().catch(() => { app.lideres = null; return []; });
  let cargos = new Map(); app.lideres?.then((l) => { cargos = new Map(l.map((x) => [x.persona, nombreCargo(x.area, app.espacio, nombreEspacio(app.espacio))])); if (cargos.size && page.isConnected) draw(); });
  // Quien ya tiene su cuenta aceptada se entera aquí de que alguien espera.
  if (app.cuenta?.sesion()) app.cuenta.porAceptar().then((l) => { piden = l || []; if (piden.length && page.isConnected) draw(); }, () => {});
  function draw() {
    const todos = porNombre(store.people());
    if (!todos.length) { page.replaceChildren(primeraBajada(app) ? bajando('Bajando el equipo…') : h('div', { class: 'cn-empty' }, h('h3', {}, 'Aún no hay nadie'), h('p', {}, 'Cada uno puede anotarse desde su teléfono, o los agregas tú.'), h('div', { class: 'cn-row center wrap' }, h('button', { class: 'cn-btn primary', onclick: () => app.nav('/entrar') }, 'Anotarme'), h('button', { class: 'cn-btn', onclick: () => personSheet(app, null) }, 'Agregar a alguien')))); return; }
    const roles = [...new Set(todos.flatMap((p) => p.roles || []))].sort((a, b) => a.localeCompare(b, 'es')); if (!roles.includes(rol)) rol = '';
    const fila = (p) => {
      const prox = proximoDe(store.setlists(), p.id, todayISO());
      // Sin turno por delante: hace cuánto no sirve, para repartir mejor.
      const antes = prox ? '' : turnosDe(store.setlists(), p.id, todayISO()).hechos[0]?.l.date;
      return h('button', { class: 'cn-rowbtn', onclick: () => app.nav(p.id === store.settings().yo ? '/yo' : `/persona/${p.id}`) }, avatar(p), h('div', {}, h('b', {}, p.name), h('small', {}, [cargos.get(p.id), enLista(p.roles) || 'Sin rol'].filter(Boolean).join(' · '))),
        !p.updatedAt ? h('span', { class: 'cn-estado' }, 'Solo aquí') : prox ? h('span', { class: `cn-estado ${prox.status}` }, h('span', {}, fechaCorta(prox.l.date).replace(/ de (\w{3})\w*/, ' $1')), h('small', {}, ESTADO[prox.status] || '')) : antes ? h('span', { class: 'cn-estado' }, h('small', {}, `Sirvió ${haceCuanto(antes, todayISO())}`)) : null);
    };
    page.replaceChildren(...[piden.length ? h('div', { class: 'cn-miturno' }, h('span', {}, piden.length === 1 ? `${piden[0].nombre} pide entrar` : `${piden.length} personas piden entrar`), h('button', { class: 'cn-btn sm', onclick: () => app.nav('/yo') }, 'Ver')) : null,
      roles.length > 1 ? h('div', { class: 'cn-chips cn-filtro' }, ['', ...roles].map((r) => h('button', { class: 'cn-pill' + (r === rol ? ' on' : ''), 'aria-pressed': String(r === rol), onclick: () => { rol = r; draw(); } }, r || 'Todos'))) : null,
      app.espacio === CASA ? h('button', { class: 'cn-btn cn-resumenbtn', onclick: () => app.nav('/disponibilidad') }, icon('cal', 18), 'Quién puede cada domingo') : null,
      h('div', { class: 'cn-list' }, todos.filter((p) => !rol || (p.roles || []).includes(rol)).map(fila)),
      h('button', { class: 'cn-btn cn-resumenbtn', onclick: () => app.nav('/resumen') }, 'Ver el resumen del ministerio'),
      app.sync && app.cuenta ? h('button', { class: 'cn-btn cn-resumenbtn', onclick: () => { const url = `${direccion()}${ancla(app.espacio)}/crear`; compartir(app, { text: `Esta es la app ${app.espacio === CASA ? 'del Ministerio de Alabanza' : `de ${nombreEspacio(app.espacio)}`}. Ábrela y crea tu cuenta: ${url}` }, 'Invitación copiada: pégala en el chat del equipo'); } }, icon('link', 18), 'Invitar al equipo') : null].filter(Boolean));
  }
  const view = h('div', { class: 'cn-view' }, brandHeader('Equipo', '', iconBtn('plus', 'Agregar a alguien', () => personSheet(app, null))), h('div', { class: 'cn-scroll' }, page));
  draw(); app.onCleanup(store.on(draw)); alTerminarBajada(app, draw); return view;
}
