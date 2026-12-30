import { enDireccionVieja, avisoMudanza } from '../mudanza.js';
import { avisoInstalar } from '../instalar.js';
import { delCulto } from '../partituras.js';
import { nombreLugar } from '../sonido.js';
import { mios as miParte, momentos } from '../programa.js';
import { fechasDelSemestre, puede } from '../disponibilidad.js';
import { tiraDomingos } from './disponibilidad.js';
import { sugerencias } from '../tildes.js';
import { botonTraer } from './traer.js';
import { avatar, textoLibre, reemplazoSheet } from './persona.js';
import { esNuevo, primerosPasos } from './ayuda.js';
import { h, icon, iconBtn, conNombre, norm, calza, fmtDate, cuantos } from '../ui.js';
import { formatKey } from '../chords.js';
import { sampleSongs } from '../seed.js';
import { CASA, nombreDe } from '../espacio.js';
import { localISO } from '../dates.js';
import { afinadorSheet } from './afinador.js';
import { knowsKey, resolveArr } from '../store.js';
import { miTurno } from './persona.js';
import { nuevas, frase, destacada } from './novedades.js';
import { tieneAcordes, usoDeCanciones, haceCuanto, buscarEnLetra, loQueCanta, convocado, tonoDelProximo, puestosLibres } from '../historial.js';

const LOGO = () => h('img', { class: 'cn-logo', src: new URL('../../icons/icon-v4-192.png', import.meta.url).href, alt: 'Ministerio de Alabanza' });

export function brandHeader(title, sub, actions) {
  return h('header', { class: 'cn-top home' }, h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, title), sub ? h('div', { class: 'cn-sub' }, sub) : null), actions);
}

/** Día y mes en grande; el lector de pantalla usa la fecha escrita al lado. */
export const fechaGrande = (iso) => (iso ? h('div', { class: 'cn-fecha', 'aria-hidden': 'true' }, h('b', {}, String(+iso.slice(8))), h('span', {}, new Date(iso + 'T12:00:00').toLocaleDateString('es-CL', { month: 'short' }).replace('.', ''))) : null);

/** Recién instalada, la app parte vacía mientras baja lo compartido: no es lo mismo que no tener nada. */
export const primeraBajada = (app) => !!app.sync && !app.sync.status.at && app.sync.status.state !== 'error' && navigator.onLine !== false;
export const bajando = (texto) => h('div', { class: 'cn-bajando', role: 'status' }, h('p', {}, texto), h('i'), h('i'), h('i'), h('i'));
export const alTerminarBajada = (app, draw) => { if (primeraBajada(app)) app.onCleanup(app.sync.on(() => { if (!primeraBajada(app)) draw(); })); };

/** Se abrió un enlace compartido y aún no baja: se espera antes de decir que no existe. */
export function esperando(app, texto) {
  if (!primeraBajada(app)) return null;
  alTerminarBajada(app, app.recargar);
  return h('div', { class: 'cn-view' }, h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-list', style: 'padding-top:32px' }, bajando(texto))));
}

const SIN = '\0sin-acordes', MIAS = '\0mias', TIL = '\0tildes';
let memoria = { q: '', tag: '', sort: 'title' }; // lo que se estaba mirando, para volver a lo mismo
/** Desde «Pendientes»: llegar con el filtro puesto. */
export const verPendiente = (cual) => { memoria = { q: '', tag: cual === 'tildes' ? TIL : SIN, sort: 'title' }; };

export function libraryView(app) {
  const { store } = app;
  // La búsqueda solo se repone al volver de una canción; el filtro y el orden, siempre.
  let { tag, sort } = memoria, q = /^\/song\//.test(app.anterior || '') ? memoria.q : '';
  const list = h('div', { class: 'cn-list songs' });
  const chips = h('div', { class: 'cn-chips' });
  const nextBox = h('div', { class: 'cn-nextwrap' });
  const novBox = h('div', { class: 'cn-nextwrap' });
  const pidenBox = h('div', { class: 'cn-nextwrap' });
  // Sin señal: que se sepa que lo anotado todavía no lo ven los demás.
  const redBox = h('div', { class: 'cn-nextwrap' });
  const pintarRed = ({ state }) => {
    if (state === 'sync') return; // mientras reintenta, el aviso se queda como está
    const n = state === 'error' ? store.pending().length : 0;
    redBox.replaceChildren();
    if (n) redBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.sync.now() }, icon('link', 18), h('span', {}, h('b', {}, `${cuantos(n, 'cambio', 'cambios')} sin subir`), h('small', {}, 'Sin conexión. Se suben solos; toca para probar ahora')), icon('chevR', 18)));
  };
  if (app.sync) { pintarRed(app.sync.status); app.onCleanup(app.sync.on(pintarRed)); }
  // Quien ya está aceptado se entera de que alguien espera, sin tener que entrar a «Yo». Se pregunta una vez por apertura.
  function avisarPiden() {
    if (!app.cuenta?.sesion()) return;
    app.piden ||= app.cuenta.mia().then((m) => (m?.aprobada ? app.cuenta.porAceptar() : [])).catch(() => { app.piden = null; return []; });
    app.piden.then((l) => {
      pidenBox.replaceChildren();
      if (l?.length) pidenBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => { app.verPiden = true; app.nav('/yo'); } }, icon('users', 18), h('span', {}, h('b', {}, l.length === 1 ? `${l[0].nombre} pide entrar` : `${l.length} cuentas piden entrar`)), icon('chevR', 18)));
    });
  }
  const campana = conNombre(iconBtn('bell', 'Qué ha pasado', () => app.nav('/novedades'), 'cn-campana'), 'Novedades');
  const search = h('input', { type: 'search', placeholder: 'Buscar canción o letra', 'aria-label': 'Buscar', value: q, oninput: (e) => { q = norm(e.target.value).trim(); scroller.classList.toggle('buscando', !!q); draw(); } });
  const sortSel = h('select', { 'aria-label': 'Ordenar', onchange: (e) => { sort = e.target.value; draw(); } },
    h('option', { value: 'title' }, 'A–Z'), h('option', { value: 'recent' }, 'Recientes'), h('option', { value: 'key' }, 'Tono'), h('option', { value: 'rest' }, 'Menos cantadas'));
  sortSel.value = sort;

  // A quien todavía no tiene foto se le propone una sola vez: con fotos el equipo se reconoce de un vistazo.
  const fotoBox = h('div', { class: 'cn-nextwrap' });
  function drawFoto() {
    const yo = store.yo();
    fotoBox.replaceChildren();
    // Un recordatorio a la vez: primero los domingos.
    // Quien recién llega ve primero qué se espera de él.
    if (yo && app.espacio === CASA && esNuevo(store)) {
      fotoBox.append(h('div', { class: 'cn-aviso-foto' }, h('button', { class: 'cn-aviso-nov', onclick: () => primerosPasos(app) }, icon('nota', 18), h('span', {}, h('b', {}, '¿Primera vez aquí?'), h('small', {}, 'Qué se espera de ti y a quién preguntarle')), icon('chevR', 18)),
        iconBtn('x', 'No mostrar más', () => { store.setSetting('sinPrimerosPasos', true); drawFoto(); })));
      return;
    }
    if (!yo || yo.foto || store.settings().sinAvisoFoto || nextBox.querySelector('.cn-aviso-disp')) return;
    fotoBox.append(h('div', { class: 'cn-aviso-foto' }, h('button', { class: 'cn-aviso-nov', onclick: () => app.nav('/perfil') }, icon('user', 18), h('span', {}, h('b', {}, 'Pon tu foto'), h('small', {}, 'Para que el equipo te reconozca')), icon('chevR', 18)),
      iconBtn('x', 'No mostrar más', () => { store.setSetting('sinAvisoFoto', true); drawFoto(); })));
  }

  /** Las caras de quienes van. */
  const caras = (team) => {
    const van = team.filter((x) => x.status !== 'no').map((x) => store.person(x.pid)).filter(Boolean);
    return van.length ? h('div', { class: 'cn-caras', 'aria-hidden': 'true' }, van.slice(0, 6).map((p) => avatar(p)), van.length > 6 ? h('span', { class: 'cn-avatar' }, `+${van.length - 6}`) : null) : null;
  };
  function drawNext() {
    const t = localISO();
    const next = [...store.setlists()].filter((l) => l.date >= t).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))[0];
    nextBox.innerHTML = '';
    if (!next) {
      if (!store.settings().yo && store.people().length) nextBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav('/entrar') }, icon('user', 18), h('span', {}, h('b', {}, '¿Quién eres?'), h('small', {}, 'Para guardar tus turnos y tu parte')), icon('chevR', 18)));
      return;
    }
    const team = (next.team || []).filter(convocado), yes = team.filter((x) => x.status === 'yes').length;
    nextBox.append(h('div', { class: 'cn-proximo' }, h('a', { class: 'cn-next', href: `#/set/${next.id}`, onclick: (e) => { e.preventDefault(); app.nav(`/set/${next.id}`); } },
      fechaGrande(next.date),
      h('div', { class: 'cn-songinfo' }, h('b', {}, next.name || 'Servicio'),
        h('small', {}, [next.date === t ? 'Hoy' : fmtDate(next.date).split(',')[0], next.time].filter(Boolean).join(' · ')),
        h('small', {}, [next.items.length ? `${next.items.length} ${next.items.length === 1 ? 'canción' : 'canciones'}` : '', team.length && app.espacio === CASA ? `van ${yes} de ${team.length}` : ''].filter(Boolean).join(' · ')), caras(team))), miTurno(app, next)));
    // A quien arma el equipo: qué puesto quedó vacío y quién más lo hace.
    if (app.espacio === CASA && app.manda()) for (const x of puestosLibres(store.setlists(), next).slice(0, 3)) nextBox.append(h('button', { class: 'cn-aviso-nov cn-falta', onclick: () => reemplazoSheet(app, next, x.rol, (p) => { if (p) app.nav(`/set/${next.id}`); }) }, icon('users', 18),
      h('span', {}, h('b', {}, textoLibre(store, x)), h('small', {}, 'Ver quién más puede')), icon('chevR', 18)));
    // Y qué canciones de ese culto siguen sin acordes: se ve con tiempo, no el domingo.
    const sinAc = app.manda() ? [...new Map(next.items.map((x) => store.song(x.songId)).filter((s) => s && !tieneAcordes(s)).map((s) => [s.id, s])).values()] : [];
    if (sinAc.length) nextBox.append(h('button', { class: 'cn-aviso-nov cn-falta', onclick: () => app.nav(sinAc.length === 1 ? `/song/${sinAc[0].id}` : `/set/${next.id}`) }, icon('texto', 18),
      h('span', {}, h('b', {}, `Faltan acordes en ${cuantos(sinAc.length, 'canción', 'canciones')}`), h('small', {}, sinAc.map((s) => s.title || 'Sin título').join(' · '))), icon('chevR', 18)));
    // El atajo de cada momento: el día del culto, las canciones; antes, ensayar lo que me toca.
    const primera = next.items.findIndex((x) => store.song(x.songId)), turno = store.settings().yo ? store.turno(next, store.settings().yo) : null;
    const atajo = primera < 0 ? null : next.date === t ? ['play', 'Tocar el culto', `/set/${next.id}/play/${primera}`] : turno && turno.status !== 'no' ? ['play', 'Ensayar para este culto', `/set/${next.id}/ensayar`] : null;
    if (atajo) nextBox.append(h('button', { class: 'cn-btn primary cn-atajo', onclick: () => app.nav(atajo[2]) }, icon(atajo[0], 18), atajo[1]));
    if (next.date === t && momentos(next).length) nextBox.append(h('button', { class: 'cn-btn cn-atajo', onclick: () => app.nav(`/set/${next.id}/programa`) }, icon('texto', 18), 'Ver el programa de hoy'));
    // A quien lee partitura, las suyas a un toque.
    const partes = delCulto(next, store.scores(), store.yo()?.roles);
    if (partes.mias && (!turno || turno.status !== 'no')) nextBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav(`/score/${partes.lista[0].id}`) }, icon('book', 18),
      h('span', {}, h('b', {}, partes.mias === 1 ? 'Tu partitura para este culto' : `Tus ${partes.mias} partituras para este culto`), h('small', {}, partes.lista.map((p) => p.title).join(' · '))), icon('chevR', 18)));
    // Su canal de la mesa, a un toque, cuando el sonido ya está armado.
    const canal = (next.sonido || []).find((x) => x.pid && x.pid === store.settings().yo);
    if (canal) nextBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav(`/set/${next.id}/sonido`) }, icon('live', 18),
      h('span', {}, h('b', {}, `Tu canal: ${canal.canal || '?'}`), h('small', {}, [canal.que, nombreLugar(canal.lugar).toLowerCase()].filter(Boolean).join(' · '))), icon('chevR', 18)));
    // Mientras no complete el semestre, los domingos quedan a la vista.
    const ficha = store.yo();
    if (ficha && fechasDelSemestre(t, store.setlists()).some((f) => !puede(ficha, f))) nextBox.append(...[tiraDomingos(app)].filter(Boolean));
    const toca = miParte(next, store.settings().yo);
    if (toca.length) nextBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav(`/set/${next.id}/programa`) }, icon('texto', 18),
      h('span', {}, h('b', {}, `Te toca: ${toca.map((m) => m.que).join(', ')}`), h('small', {}, 'En el programa del culto')), icon('chevR', 18)));
    // Me pueden haber convocado a otro más adelante: que no quede escondido.
    const yo = store.settings().yo, sinResponder = yo ? store.setlists().filter((l) => l.date >= t && l.id !== next.id && store.turno(l, yo)?.status === 'pending').length : 0;
    if (sinResponder) nextBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav('/yo') }, icon('cal', 18), h('span', {}, h('b', {}, sinResponder === 1 ? 'Te falta responder 1 turno' : `Te faltan responder ${sinResponder} turnos`)), icon('chevR', 18)));
  }

  /** Lo que pasó mientras no estaba: la campana lo cuenta y la primera se lee aquí mismo. */
  function drawNov() {
    const n = store.settings().yo ? nuevas(store) : [];
    campana.dataset.n = n.length ? (n.length > 9 ? '9+' : String(n.length)) : '';
    campana.setAttribute('aria-label', n.length ? `Qué ha pasado: ${n.length} sin ver` : 'Qué ha pasado');
    novBox.replaceChildren();
    if (!n.length) return;
    const una = destacada(store, n), [quien, que] = frase(store, una);
    novBox.append(h('button', { class: 'cn-aviso-nov', onclick: () => app.nav('/novedades') }, icon('bell', 18),
      h('span', {}, h('b', {}, quien), ` ${que} · ${una.titulo}`, n.length > 1 ? h('small', {}, `y ${n.length - 1} ${n.length === 2 ? 'cosa' : 'cosas'} más`) : null), icon('chevR', 18)));
  }
  function draw() {
    memoria = { q, tag, sort };
    drawNext(); drawNov(); drawFoto();
    const all = store.songs();
    const today = localISO(), uso = usoDeCanciones(store.setlists(), today);
    const sin = all.filter((s) => !tieneAcordes(s)).length;
    const conTildes = new Set(all.filter((s) => sugerencias(s).length).map((s) => s.id));
    if (tag === TIL && !conTildes.size) tag = '';
    if (tag === SIN && !sin) tag = '';
    const yo = store.settings().yo, mias = new Set(yo ? loQueCanta(store.setlists(), yo, '9999-12-31').map((x) => x.songId) : []);
    if (tag === MIAS && !all.some((s) => mias.has(s.id))) tag = '';
    const pasa = (s) => (!tag ? true : tag === SIN ? !tieneAcordes(s) : tag === TIL ? conTildes.has(s.id) : tag === MIAS ? mias.has(s.id) : (s.tags || []).some((t) => norm(t) === norm(tag)));
    // «Himno» e «himno» son la misma etiqueta
    const tags = [...new Map(all.flatMap((s) => s.tags || []).map((t) => [norm(t), t])).values()].sort((a, b) => a.localeCompare(b, 'es'));
    if (tag && tag !== SIN && tag !== MIAS && tag !== TIL && !tags.some((t) => norm(t) === norm(tag))) tag = '';
    chips.innerHTML = '';
    const hayMias = all.some((s) => mias.has(s.id));
    if (tags.length || sin || hayMias) {
      chips.append(h('button', { class: 'cn-pill' + (tag ? '' : ' on'), onclick: () => { tag = ''; draw(); } }, 'Todas'));
      if (hayMias) chips.append(h('button', { class: 'cn-pill' + (tag === MIAS ? ' on' : ''), onclick: () => { tag = tag === MIAS ? '' : MIAS; draw(); } }, 'Las que canto'));
      if (sin) chips.append(h('button', { class: 'cn-pill' + (tag === SIN ? ' on' : ''), onclick: () => { tag = tag === SIN ? '' : SIN; draw(); } }, `Sin acordes · ${sin}`));
      if (conTildes.size) chips.append(h('button', { class: 'cn-pill' + (tag === TIL ? ' on' : ''), onclick: () => { tag = tag === TIL ? '' : TIL; draw(); } }, `Tildes · ${conTildes.size}`));
      tags.forEach((t) => chips.append(h('button', { class: 'cn-pill' + (norm(tag) === norm(t) ? ' on' : ''), onclick: () => { tag = norm(tag) === norm(t) ? '' : t; draw(); } }, t)));
    }
    let rows = all.filter((s) => pasa(s) && (!q || calza([s.title, s.artist, ...(s.tags || [])].join(' '), q) || buscarEnLetra(s, q)));
    const last = (s) => uso.get(s.id)?.ultima || '';
    rows.sort(sort === 'rest' ? (a, b) => last(a).localeCompare(last(b)) || a.title.localeCompare(b.title, 'es') : sort === 'recent' ? (a, b) => b.updatedAt - a.updatedAt : sort === 'key' ? (a, b) => (knowsKey(a) ? a.key : 'Z').localeCompare(knowsKey(b) ? b.key : 'Z') || a.title.localeCompare(b.title) : (a, b) => a.title.localeCompare(b.title, 'es'));
    // Al buscar: primero los que calzan en el título, al final los que solo calzan en la letra.
    if (q) { const lugar = (s) => { const t = norm(s.title); return t.startsWith(q) ? 0 : t.includes(q) ? 1 : 2; }; rows = rows.map((s) => [lugar(s), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
    list.innerHTML = '';
    if (!all.length && primeraBajada(app)) { list.append(bajando('Bajando las canciones…')); return; }
    if (!all.length) {
      list.append(h('div', { class: 'cn-empty' }, icon('music', 40), h('h3', {}, 'Todavía no hay canciones'), h('p', {}, 'Agrega tu primera canción, pega una con acordes o importa un archivo.'),
        h('div', { class: 'cn-row center' }, h('button', { class: 'cn-btn primary', onclick: () => app.nav('/song/new') }, 'Nueva canción'),
          h('button', { class: 'cn-btn', onclick: () => { sampleSongs().forEach((s) => store.saveSong(s)); } }, 'Cargar ejemplos'))));
      return;
    }
    if (!rows.length) { list.append(h('div', { class: 'cn-empty' }, h('p', {}, 'Nada coincide con tu búsqueda.'))); return; }
    const n = store.settings().notation, servicios = store.setlists();
    const tonoDe = (s) => tonoDelProximo(servicios, s.id)?.item.key || (knowsKey(s) ? resolveArr(s).key || s.key : '');
    const detail = (s) => {
      const hit = q && !calza([s.title, s.artist, ...(s.tags || [])].join(' '), q) && buscarEnLetra(s, q);
      if (hit) return `«${hit}»`;
      const u = uso.get(s.id);
      return [s.artist, (s.tags || []).slice(0, 2).join(', '), u ? `cantada ${haceCuanto(u.ultima, today)}` : ''].filter(Boolean).join(' · ');
    };
    rows.forEach((s) => list.append(h('a', { class: 'cn-songrow', href: `#/song/${s.id}`, onclick: (e) => { e.preventDefault(); app.nav(`/song/${s.id}`); } },
      h('div', { class: 'cn-songinfo' }, h('b', {}, s.title || 'Sin título'), h('small', {}, detail(s))),
      tonoDe(s) ? h('span', { class: 'cn-keybadge' }, formatKey(tonoDe(s), n)) : null)));
  }

  // El título grande se va con la lista; al bajar, su nombre queda en la barra y el buscador, a mano.
  const titular = !app.espacio || app.espacio === CASA ? 'Ministerio de Alabanza' : nombreDe(app.espacio);
  const barra = h('div', { class: 'cn-iglesia' }, LOGO(), h('span', { 'aria-hidden': 'true' }, titular));
  const top = h('header', { class: 'cn-top marca' }, barra, campana, conNombre(iconBtn('diapason', 'Afinador', () => afinadorSheet(app)), 'Afinador'), conNombre(iconBtn('plus', 'Nueva canción', () => app.nav('/song/new')), 'Canción'));
  const titulo = h('h1', { class: 'cn-portada' }, titular);
  const scroller = h('div', { class: 'cn-scroll' }, titulo, enDireccionVieja() ? avisoMudanza(app) : avisoInstalar(app), nextBox, redBox, pidenBox, novBox, fotoBox, h('h2', { class: 'cn-h3 cn-titcanciones' }, 'Canciones'), botonTraer(app), h('div', { class: 'cn-toolrow fija' }, h('div', { class: 'cn-searchbox' }, icon('search', 18), search), sortSel), chips, list);
  scroller.classList.toggle('buscando', !!q);
  scroller.addEventListener('scroll', () => top.classList.toggle('bajo', scroller.scrollTop > titulo.offsetHeight), { passive: true });
  const view = h('div', { class: 'cn-view' }, top, scroller);
  draw(); avisarPiden();
  app.onCleanup(store.on(draw)); alTerminarBajada(app, draw);
  return view;
}
