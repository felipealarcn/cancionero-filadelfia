// Quién usa este teléfono, las fichas del equipo y los turnos de cada uno. Para esto no hace falta cuenta; la cuenta es para los números (ver cuenta.js).
import { pendientes } from '../pendientes.js';
import { mios as miParte } from '../programa.js';
import { desactivar } from '../avisos.js';
import { verPendiente } from './library.js';
import { filaAvisos } from './avisos.js';
import { nombreCargo, cargoDe } from '../cuenta.js';
import { CASA, nombreDe } from '../espacio.js';
import { ancla } from '../espacio.js';
import { sugerencias } from '../tildes.js';
import { h, icon, iconBtn, sheet, field, fmtDate, cuantos, norm } from '../ui.js';
import { puede, porDisponibilidad, marcarRespuesta } from '../disponibilidad.js';
import { GRUPOS, ROLES, AL_ELEGIR, enLista, corto, iniciales, parteDeRoles, puestos, unirPuestos } from '../roles.js';
import { turnosDe, porRol, loQueCanta, tieneAcordes, convocado } from '../historial.js';
import { formatKey } from '../chords.js';
import { cuentaBox } from './cuenta.js';
import { crearView } from './perfil.js';
import { fotoValida } from '../foto.js';
import { localISO } from '../dates.js';
import { telWhatsApp } from '../telefono.js';
import { icsDeServicio, enlaceGoogle } from '../calendario.js';
import { download, esIOS, borrar } from '../ui.js';
import { direccion } from '../mudanza.js';
import { brandHeader, fechaGrande, esperando } from './library.js';

export const ESTADO = { pending: 'Por confirmar', yes: 'Va', no: 'No puede' };
export const porNombre = (l) => [...l].sort((a, b) => a.name.localeCompare(b.name, 'es'));

export const avatar = (p, cls = '') => h('span', { class: 'cn-avatar ' + cls, 'aria-hidden': 'true' }, fotoValida(p?.foto) ? h('img', { src: p.foto, alt: '' }) : p?.name?.trim() ? iniciales(p.name) : icon('user', 18));

/** Pastillas para marcar uno o varios roles. El primero que se marca es el principal. */
export function elegirRoles(roles, onChange) {
  const caja = h('div', { class: 'cn-roles' });
  const cambiar = (r) => { roles = roles.includes(r) ? roles.filter((x) => x !== r) : [...roles, r]; onChange(roles); pintar(r); };
  function pintar(foco) {
    const pill = (r) => h('button', { type: 'button', class: 'cn-pill' + (roles.includes(r) ? ' on' : ''), 'aria-pressed': String(roles.includes(r)), 'data-r': r, onclick: () => cambiar(r) }, AL_ELEGIR[r] || r);
    const otro = h('input', { placeholder: 'Otro: escribe cuál', 'aria-label': 'Otro rol', maxlength: 30, autocomplete: 'off', enterkeyhint: 'done',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); otro.blur(); } }, onchange: () => { const v = otro.value.trim(); if (v && !roles.includes(v)) cambiar(v); } });
    const propios = roles.filter((r) => !ROLES.includes(r));
    caja.replaceChildren(...GRUPOS.map(([g, l]) => h('div', {}, h('small', {}, g), h('div', { class: 'cn-chips wrap' }, l.map(pill), g === 'Apoyo' ? propios.map(pill) : null))), otro);
    if (foco) [...caja.querySelectorAll('[data-r]')].find((x) => x.dataset.r === foco)?.focus({ preventScroll: true });
  }
  pintar(); return caja;
}

/** Baja el servicio como evento para el calendario del teléfono. */
// Directo al calendario del teléfono, sin preguntar nada.
export function alCalendario(app, l) {
  const yo = app.store.yo(), t = yo && app.store.turno(l, yo.id);
  const datos = { rol: t?.role, partes: miParte(l, yo?.id).map((m) => m.que), canciones: l.items.map((i) => app.store.song(i.songId)?.title).filter(Boolean), enlace: app.sync ? `${direccion()}${ancla(app.espacio)}/set/${l.id}` : '' };
  const abrir = (href) => { const a = h('a', { href, target: '_blank', rel: 'noopener' }); document.body.append(a); a.click(); a.remove(); };
  // En el iPhone, el evento armado aquí mismo se abre directo con «Agregar al calendario», sin avisos (probado con la app instalada).
  if (esIOS()) {
    const url = URL.createObjectURL(new Blob([icsDeServicio(l, datos)], { type: 'text/calendar' }));
    const a = h('a', { href: url, download: 'culto.ics' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  } else if (/Android/i.test(navigator.userAgent)) abrir(enlaceGoogle(l, datos));
  else download(`${(l.name || 'servicio').replace(/[^\p{L}\p{N}]+/gu, '-')}-${l.date}.ics`, icsDeServicio(l, datos), 'text/calendar');
}

/** La ficha que ya tiene ese nombre, para no crear dos de la misma persona. */
const mismoNombre = (store, nombre, menos) => store.people().find((x) => x.id !== menos && norm(x.name).replace(/\s+/g, ' ').trim() === norm(nombre).replace(/\s+/g, ' ').trim());

/** Desde ahora este teléfono es de esa persona. */
export function serYo(app, p) {
  const { store } = app;
  store.setSetting('yo', p.id);
  const parte = parteDeRoles(p.roles); if (parte && !store.settings().miParte) store.setSetting('miParte', parte);
}

/** Una línea que dice si lo de este teléfono ya lo ven los demás; tocarla sincroniza. */
let linea = null, soltar = null;
function estadoCompartido(app) {
  if (linea) return linea;
  const texto = h('span');
  linea = h('button', { class: 'cn-compartido', type: 'button', onclick: () => app.sync.now() }, h('i'), texto);
  const pintar = ({ state, at }) => {
    const n = app.store.pending().length, hora = at ? at.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
    linea.dataset.estado = state === 'error' ? 'mal' : n ? 'espera' : 'bien';
    texto.textContent = state === 'sync' ? 'Sincronizando…' : state === 'error' ? `Sin conexión${n ? ` · ${cuantos(n, 'cambio', 'cambios')} por subir` : ''}` : n ? `${cuantos(n, 'cambio', 'cambios')} por subir` : `Todo compartido con el equipo${hora ? ` · ${hora}` : ''}`;
  };
  pintar(app.sync.status); soltar = app.sync.on(pintar);
  app.onCleanup(() => { soltar?.(); linea = null; });
  return linea;
}

// ---------------- Entrar
export function entrarView(app) {
  const { store } = app;
  // Sin nadie anotado todavía no hay de dónde elegir: directo a crear el perfil.
  if (!store.people().length) return crearView(app);
  const page = h('div', { class: 'cn-page cn-entrar' });
  const listo = (p) => { serYo(app, p); app.toast(`Hola, ${p.name.split(' ')[0]}`); if (/^\/(set|song)\//.test(app.anterior || '')) app.reemplazar(app.anterior); else app.reemplazar('/yo'); };
  const enlaceBtn = (t, fn) => h('button', { class: 'cn-btn cn-texto', onclick: fn }, t);
  const conCuenta = () => (app.cuenta && !app.cuenta.sesion() ? enlaceBtn('Ya tengo cuenta', () => app.nav('/ingresar')) : null);

  function eligeNombre() {
    const fila = (p) => h('button', { class: 'cn-rowbtn', onclick: () => {
      if (!p.updatedAt) store.savePerson(p);
      listo(p);
    } }, avatar(p), h('div', {}, h('b', {}, p.name), h('small', {}, enLista(p.roles))));
    page.replaceChildren(...[h('h2', {}, '¿Quién eres?'), h('p', { class: 'cn-muted' }, 'La app te muestra tus turnos, tus canciones y los videos de tu parte.'), h('div', { class: 'cn-list' }, porNombre(store.people()).map(fila)),
      h('button', { class: 'cn-btn primary', onclick: () => { if (store.yo()) store.setSetting('yo', ''); app.nav('/crear'); } }, 'No estoy, soy nuevo'), conCuenta()].filter(Boolean));
    app.root.querySelector('.cn-scroll')?.scrollTo(0, 0);
  }

  eligeNombre();
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior ? history.back() : app.nav('/'))), h('div', { class: 'cn-titlewrap' })), h('div', { class: 'cn-scroll' }, page));
}

// ---------------- Editar una ficha
/** La ficha de otra persona la corrige un líder; la que solo está en este teléfono, cualquiera. */
const puedeCorregir = (app, p) => !p?.updatedAt || app.manda();
export function personSheet(app, p, onSave) {
  const { store } = app, soyYo = !!p && store.settings().yo === p.id;
  const d = p ? { ...p, roles: [...(p.roles || [])] } : { name: '', roles: [], phone: '' };
  // Quien lidera, con su cuenta, anota el número para todo el equipo; los demás, solo en su teléfono.
  const paraTodos = !!app.cuenta?.sesion() && app.manda();
  const s = sheet(app.root, { title: soyYo ? 'Mis datos' : p ? 'Editar ficha' : 'Agregar al equipo', wide: true, content: h('div', { class: 'cn-stack' },
    field('Nombre', h('input', { value: d.name, autocomplete: 'off', maxlength: 80, oninput: (e) => { d.name = e.target.value; } })),
    h('div', {}, h('b', {}, soyYo ? 'En qué sirvo' : 'En qué sirve'), elegirRoles(d.roles, (r) => { d.roles = r; })),
    soyYo ? null : field('WhatsApp', h('input', { type: 'tel', inputmode: 'tel', value: d.phone || '', placeholder: '9 1234 5678', oninput: (e) => { d.phone = e.target.value; } }), paraTodos ? 'Queda para todo el equipo, solo para convocarle.' : 'Queda solo en este teléfono, para convocarle.'),
    h('div', { class: 'cn-row cn-mitades cn-pie' },
      p && puedeCorregir(app, p) ? h('button', { class: 'cn-btn danger', onclick: async () => {
        if (!(await app.confirm({ title: 'Eliminar del equipo', text: `${p.name} saldrá del equipo y de todos los servicios, también en los demás teléfonos.`, ok: 'Eliminar', danger: true }))) return;
        s.close(); borrar(app, 'person', p.id, p.name, '/team');
      } }, 'Eliminar') : null,
      h('button', { class: 'cn-btn primary', onclick: async () => {
        d.name = d.name.trim(); if (!d.name) { app.toast('Falta el nombre'); return; }
        const ya = !p && mismoNombre(store, d.name);
        if (ya && !(await app.confirm({ title: `Ya está ${ya.name}`, text: 'Hay una ficha con ese nombre. ¿Agregar otra igual?', ok: 'Agregar otra' }))) return;
        const antes = store.person(d.id)?.phone || '';
        const g = store.savePerson({ ...(store.person(d.id) || {}), ...d }); s.close(); onSave?.(g);
        const n = telWhatsApp(d.phone);
        if (paraTodos && !soyYo && n && (d.phone || '') !== antes) compartirNumero(app, g.id, n);
      } }, 'Guardar'))) });
}

/** La base solo acepta el número de una ficha que ya tiene: primero se sube lo pendiente. */
async function compartirNumero(app, pid, numero) {
  try {
    await app.sync?.now();
    if (!(await app.cuenta.anotarNumero(pid, numero))) throw new Error('sin ficha');
    app.toast('El número quedó para todo el equipo');
  } catch { app.toast('El número quedó solo en este teléfono. Vuelve a guardarlo cuando tengas señal'); }
}

// ---------------- Falta alguien: quién más hace eso
/** «Falta batería: Tomás no puede» */
export function textoLibre(store, { rol, no }) {
  const n = no.map((pid) => store.person(pid)).filter(Boolean).map((p) => corto(p, store.people()));
  return `Falta ${rol.toLowerCase()}${n.length ? `: ${enLista(n)} no ${n.length === 1 ? 'puede' : 'pueden'}` : ''}`;
}
/** Quienes tienen ese puesto en su ficha y no están en el culto; primero los que pueden ese día. */
export function reemplazoSheet(app, l, rol, alElegir) {
  const { store } = app, libres = porDisponibilidad(store.people().filter((p) => !store.turno(l, p.id)), l.date);
  // Primero quienes lo hacen; los demás aparecen si se piden: la ficha no siempre dice todo lo que alguien sabe hacer.
  const gente = libres.filter((p) => (p.roles || []).includes(rol)), otros = libres.filter((p) => !(p.roles || []).includes(rol));
  const fila = (p) => h('button', { class: 'cn-rowbtn', onclick: () => {
    s.close(); const v = store.setlist(l.id); if (!v || store.turno(v, p.id)) return;
    store.ponerTurno(v, p.id, { role: rol, status: 'pending' }); app.sync?.schedule(300);
    app.toast(`${p.name} quedó por confirmar`, app.manda() && { texto: 'Deshacer', fn: () => { const x = store.setlist(l.id); if (!x) return; store.quitarTurno(x, p.id); app.sync?.schedule(300); if (['/', `/set/${l.id}`].includes(app.ruta)) app.recargar(); } });
    alElegir?.(p);
  } }, avatar(p), h('div', {}, h('b', {}, p.name), h('small', {}, { si: 'Puede ese día', no: 'Marcó que no puede ese día' }[puede(p, l.date)] || 'No ha dicho si puede')), icon('plus', 18));
  const lista = h('div', { class: 'cn-list' }, gente.map(fila));
  const s = sheet(app.root, { title: `¿Quién puede en ${rol.toLowerCase()}?`, content: h('div', { class: 'cn-stack' },
    gente.length ? h('p', { class: 'cn-muted' }, 'Al tocar su nombre queda por confirmar en este culto. Después puedes escribirle.') : h('p', { class: 'cn-muted' }, `Nadie más tiene «${rol}» en su ficha.`),
    lista,
    otros.length ? h('button', { class: 'cn-btn', onclick: (e) => { e.currentTarget.remove(); lista.append(...otros.map(fila)); } }, 'Elegir a otra persona') : null,
    gente.length || otros.length ? null : h('button', { class: 'cn-btn', onclick: () => { s.close(); app.nav('/team'); } }, 'Ver el equipo')) });
}

// ---------------- Mi turno en un servicio: anotarme, confirmar o avisar que no puedo
export function miTurno(app, l, { alCambiar } = {}) {
  const { store } = app, yo = store.yo(), t = yo && store.turno(l, yo.id), caja = h('div', { class: 'cn-miturno' });
  const poner = (c, msg) => {
    const antes = t && { role: t.role || '', status: t.status || 'pending' };
    // Quién dirige lo decide un líder: nadie se lo pone solo.
    if (c.role && !app.manda() && puestos(c.role).includes('Dirección') && !puestos(t?.role).includes('Dirección')) {
      c = { ...c, role: unirPuestos(puestos(c.role).filter((r) => r !== 'Dirección')) };
      msg = 'Quedaste anotado. Quién dirige lo pone un líder';
    }
    store.ponerTurno(l, yo.id, c);
    const desmarcar = app.espacio === CASA ? marcarRespuesta(store, yo.id, l, c.status, localISO()) : () => {};
    app.sync?.schedule(300); alCambiar?.();
    // Un dedazo no debe sacar a nadie del domingo.
    if (msg) app.toast(msg, { texto: 'Deshacer', fn: () => { const v = store.setlist(l.id); if (!v) return; if (antes) store.ponerTurno(v, yo.id, antes); else store.quitarTurno(v, yo.id); desmarcar(); app.sync?.schedule(300); alCambiar?.(); } });
  };
  const anotar = (role) => poner({ role, status: 'yes' }, `Quedaste en ${role || 'el equipo'}`);
  // Se puede servir en varias cosas el mismo día: se marcan todas y se guarda una vez.
  const elegir = () => {
    const propios = yo.roles || [];
    let van = t?.role ? puestos(t.role) : propios.length === 1 ? [...propios] : [];
    const s = sheet(app.root, { title: '¿En qué vas a servir?', content: h('div', { class: 'cn-stack' },
      h('p', { class: 'cn-muted' }, 'Marca todo lo que harás ese día.'),
      elegirRoles(van, (r) => { van = r; }),
      h('button', { class: 'cn-btn primary', onclick: () => { if (!van.length) { app.toast('Marca al menos uno'); return; } s.close(); anotar(unirPuestos(van)); } }, 'Guardar')) });
  };
  // Un culto que ya pasó no se confirma: solo se cuenta lo que fue (se corrige en el equipo del servicio).
  if (l.date && l.date < localISO()) {
    caja.append(h('span', {}, !t ? 'Ese culto ya pasó' : t.status === 'no' ? 'Avisaste que no podías' : t.role ? `Te tocó ${t.role}` : 'Estabas en el equipo'));
    return caja;
  }
  // En una actividad no hay que confirmar: se está en todo.
  if (app.espacio !== CASA && t) caja.append(h('span', {}, t.role ? `Sirves en ${t.role}` : 'Estás en el equipo'), h('div', { class: 'cn-row' },
    h('button', { class: 'cn-btn sm', 'aria-label': 'Agregar a mi calendario', onclick: () => alCalendario(app, l) }, icon('cal', 16), 'Calendario')));
  else if (app.espacio !== CASA) caja.append(h('span', {}, yo ? 'Apareces en el equipo apenas se guarde tu ficha' : '¿Sirves aquí?'), ...(yo ? [] : [h('button', { class: 'cn-btn sm', onclick: () => app.nav('/entrar') }, 'Decir quién soy')]));
  else if (!yo) caja.append(h('span', {}, '¿Sirves en este culto?'), h('button', { class: 'cn-btn sm', onclick: () => app.nav('/entrar') }, 'Decir quién soy'));
  else if (!t) caja.append(h('span', {}, 'No estás en este servicio'), h('div', { class: 'cn-row' },
    // Avisar antes de que lo convoquen: así quien arma el equipo ya lo sabe.
    h('button', { class: 'cn-btn sm', onclick: () => poner({ role: '', status: 'no' }, 'Avisado: ese día no puedes') }, 'No puedo'),
    h('button', { class: 'cn-btn sm', onclick: elegir }, 'Anotarme')));
  else if (t.status === 'pending') caja.append(h('span', {}, t.role ? `Te toca ${t.role}. ¿Puedes?` : 'Estás en el equipo. ¿Puedes?'), h('div', { class: 'cn-row' },
    h('button', { class: 'cn-btn sm', onclick: () => poner({ status: 'no' }, 'Avisado: no puedes') }, 'No puedo'), h('button', { class: 'cn-btn sm primary', onclick: () => poner({ status: 'yes' }, 'Confirmado') }, 'Sí, voy')));
  else caja.append(h('span', {}, t.status === 'yes' ? `Vas${t.role ? ` en ${t.role}` : ''}` : 'Avisaste que no puedes'), h('div', { class: 'cn-row wrap' },
    t.status === 'yes' && l.date >= localISO() ? h('button', { class: 'cn-btn sm', 'aria-label': 'Agregar a mi calendario', onclick: () => alCalendario(app, l) }, icon('cal', 16), 'Calendario') : null,
    t.status === 'yes' ? h('button', { class: 'cn-btn sm', onclick: elegir }, 'Cambiar puesto') : null,
    h('button', { class: 'cn-btn sm', onclick: () => poner(t.status === 'yes' ? { status: 'no' } : { status: 'yes', role: t.role || yo.roles?.[0] || '' }, t.status === 'yes' ? 'Avisado: no puedes' : 'Confirmado') }, t.status === 'yes' ? 'Ya no puedo' : 'Sí puedo')));
  // Si me toca cantar, que lo sepa sin abrir canción por canción.
  const mias = yo && t?.status !== 'no' && l.date >= localISO() ? l.items.filter((it) => it.lead === yo.id && store.song(it.songId)) : [];
  const partes = t?.status !== 'no' && l.date >= localISO() ? miParte(l, yo?.id) : [];
  if (partes.length) caja.append(h('p', { class: 'cn-cantas' }, icon('texto', 16), h('span', {}, 'Te toca ', h('b', {}, partes.map((m) => m.que).join(', ')))));
  if (mias.length) caja.append(h('p', { class: 'cn-cantas' }, icon('mic', 16), h('span', {}, 'Cantas ', mias.map((it, i) => [i ? ', ' : '', h('b', {}, store.song(it.songId).title || 'Sin título'), it.key ? ` en ${formatKey(it.key, store.settings().notation)}` : '']))));
  return caja;
}

// ---------------- La ficha: turnos que vienen, historial y datos
export function personaView(app, id) {
  const { store } = app, propia = id === 'yo';
  const quien = () => (propia ? store.yo() : store.person(id));
  if (!quien()) return propia ? sinYo(app) : esperando(app, 'Bajando el equipo…') || h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Esta persona ya no está en el equipo.', h('button', { class: 'cn-btn', onclick: () => app.nav('/team') }, 'Ver el equipo')));
  const page = h('div', { class: 'cn-page' });
  // El estado de la cuenta, junto al nombre.
  const sello = h('span', { class: 'cn-sello' });
  let admin = false;
  app.cuenta?.sesion() && app.cuenta.soyAdmin?.().then((x) => { if (x) { admin = true; if (sello.textContent === 'Cuenta activa') sello.textContent = 'Administrador'; } }, () => {});
  const sellar = (m) => { sello.textContent = !app.cuenta?.sesion() ? 'Sin cuenta' : !m ? 'Falta tu número' : cargoDe(m) ? nombreCargo(cargoDe(m), app.espacio, nombreDe(app.espacio)) : admin ? 'Administrador' : m.aprobada ? 'Cuenta activa' : app.espacio === 'filadelfia' ? 'Esperando que el administrador la acepte' : 'Esperando que el líder la acepte'; sello.dataset.ok = m?.aprobada ? '1' : ''; pintarPendientes(cargoDe(m)); };
  // Lo que un líder tiene por hacer. Se calcula solo: desaparece cuando está hecho.
  const pendientes_ = h('div', {});
  const pintarPendientes = (cargo) => {
    const songs = cargo ? store.songs() : [];
    const lista = pendientes(cargo, { setlists: store.setlists(), songs, scores: store.scores(), people: store.people(), hoy: localISO(), dia: (d) => fmtDate(d).split(',').pop().trim(),
      sinAcordes: songs.filter((s) => !tieneAcordes(s)).length, conTildes: songs.filter((s) => sugerencias(s).length).length });
    const fila = (x) => h('button', { class: 'cn-rowbtn', onclick: () => { if (x.ruta) { app.nav(x.ruta); return; } verPendiente(x.lista); app.nav('/'); } }, icon(x.id === 'sonido' ? 'live' : x.id === 'programa' ? 'texto' : 'edit'), h('div', {}, h('b', {}, x.titulo), h('small', { class: 'cn-wraptext' }, x.sub)), icon('chevR', 18));
    pendientes_.replaceChildren(...(lista.length ? [h('h3', { class: 'cn-h3' }, 'Pendientes'), h('div', { class: 'cn-list' }, lista.map(fila))] : []));
  };
  sellar(null); if (app.cuenta?.sesion()) sello.textContent = 'Cuenta';
  let avisosUI = null;
  let numero = null; // el WhatsApp de la otra persona: null mientras no se sabe
  let todos = false, cuentaUI = null; // una sola: redibujarla borraría lo que se está escribiendo
  function draw() {
    const p = quien(); if (!p) { app.recargar(); return; }
    const soyYo = store.settings().yo === p.id, hoy = localISO(), { vienen, hechos } = turnosDe(store.setlists(), p.id, hoy), este = hechos.filter((x) => x.l.date.slice(0, 4) === hoy.slice(0, 4)).length;
    const abrir = (l) => (e) => { e.preventDefault(); app.nav(`/set/${l.id}`); };
    const fila = ({ l, t }) => h('a', { class: 'cn-songrow', href: `#/set/${l.id}`, onclick: abrir(l) }, fechaGrande(l.date), h('div', { class: 'cn-songinfo' }, h('b', {}, l.name || 'Servicio'), h('small', {}, [t.role, l.date >= hoy ? t.status === '' ? '' : ESTADO[t.status] || ESTADO.pending : l.date.slice(0, 4) !== hoy.slice(0, 4) ? l.date.slice(0, 4) : ''].filter(Boolean).join(' · '))), icon('chevR', 18));
    const mio = ({ l }) => h('div', { class: 'cn-turno' }, h('a', { class: 'cn-songrow', href: `#/set/${l.id}`, onclick: abrir(l) }, fechaGrande(l.date), h('div', { class: 'cn-songinfo' }, h('b', {}, l.name || 'Servicio'), h('small', {}, [fmtDate(l.date).split(',')[0], l.time, l.items.length ? cuantos(l.items.length, 'canción', 'canciones') : 'sin canciones'].filter(Boolean).join(' · '))), icon('chevR', 18)), miTurno(app, l));
    const abiertos = soyYo ? store.setlists().filter((l) => l.date >= hoy && !store.turno(l, p.id)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4) : [];
    page.replaceChildren(...[
      soyYo && app.sync ? estadoCompartido(app) : null,
      soyYo ? h('div', { class: 'cn-perfil' }, h('button', { class: 'cn-fotobtn', 'aria-label': 'Editar perfil y foto', onclick: () => app.nav('/perfil') }, avatar(p, 'enorme'), h('span', { class: 'cn-camara' }, icon('edit', 16))),
        h('h2', {}, p.name), h('p', { class: 'cn-muted' }, enLista(p.roles) || 'Sin rol todavía'), app.cuenta ? sello : null,
        h('div', { class: 'cn-row center wrap' }, h('button', { class: 'cn-btn sm', onclick: () => app.nav('/perfil') }, 'Editar perfil'), app.cuenta && !app.cuenta.sesion() ? h('button', { class: 'cn-btn sm primary', onclick: () => app.nav('/crear') }, 'Crear mi cuenta') : null))
        : h('div', { class: 'cn-ficha' }, avatar(p, 'grande'), h('div', { class: 'cn-songinfo' }, h('h2', {}, p.name), h('p', { class: 'cn-muted' }, enLista(p.roles) || 'Sin rol todavía'))),
      !p.updatedAt ? h('div', { class: 'cn-miturno' }, h('span', {}, 'Solo está en este teléfono'), h('button', { class: 'cn-btn sm', onclick: () => { store.savePerson(p); app.toast('Ahora está en todos los teléfonos'); } }, 'Compartir')) : null,
      soyYo ? pendientes_ : null,
      soyYo && app.sync ? (avisosUI ||= filaAvisos(app)) : null,
      soyYo && app.espacio === CASA ? h('button', { class: 'cn-rowbtn', onclick: () => app.nav('/disponibilidad') }, icon('cal'), h('div', {}, h('b', {}, '¿Qué domingos puedes?'), h('small', { class: 'cn-wraptext' }, 'Márcalos para que armen los equipos contigo')), icon('chevR', 18)) : null,
      soyYo ? null : escribirle(p, numero),
      h('h3', { class: 'cn-h3' }, 'Lo que viene'),
      vienen.length ? h('div', { class: 'cn-list' }, vienen.map(soyYo ? mio : fila)) : h('p', { class: 'cn-muted' }, soyYo ? 'No tienes turnos por ahora.' : 'Sin turnos por ahora.'),
      abiertos.length ? [h('h3', { class: 'cn-h3' }, 'Puedes anotarte'), h('div', { class: 'cn-list' }, abiertos.map((l) => h('div', { class: 'cn-abierto' }, fila({ l, t: { role: [fmtDate(l.date).split(',')[0], l.time].filter(Boolean).join(' · '), status: '' } }), miTurno(app, l))))] : null,
      ...canta(p),
      h('h3', { class: 'cn-h3' }, 'Historial'),
      hechos.length ? [h('p', { class: 'cn-cuenta' }, h('span', {}, soyYo ? 'Has servido' : 'Ha servido'), h('b', {}, String(este)), h('span', {}, este === 1 ? 'vez este año' : 'veces este año')),
        h('p', { class: 'cn-muted' }, porRol(hechos).map(([r, n]) => `${r} ${n}`).join(' · ')),
        h('p', { class: 'cn-muted' }, `La primera vez anotada: ${new Date(hechos[hechos.length - 1].l.date + 'T12:00:00').toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}.`),
        h('div', { class: 'cn-list' }, (todos ? hechos : hechos.slice(0, 5)).map(fila)),
        hechos.length > 5 && !todos ? h('button', { class: 'cn-btn cn-texto', onclick: () => { todos = true; draw(); } }, `Ver los ${hechos.length}`) : null]
        : h('p', { class: 'cn-muted' }, `Aquí queda cada culto en que ${soyYo ? 'sirvas' : 'sirva'}.`),
      soyYo && app.cuenta ? (cuentaUI ||= cuentaBox(app, sellar)) : null,
      soyYo ? h('div', { class: 'cn-list cn-finficha' }, h('button', { class: 'cn-rowbtn', onclick: async () => { if (!(await app.confirm({ title: 'No soy yo', text: 'Este teléfono dejará de estar a tu nombre. Tu ficha y tus turnos siguen en el equipo.', ok: 'Salir' }))) return; desactivar().catch(() => {}); app.cuenta?.salir(); store.setSetting('yo', ''); app.nav('/yo'); app.recargar(); } }, h('b', {}, `No soy ${p.name.split(' ')[0]}`))) : null,
    ].flat().filter(Boolean));
  }
  function escribirle(p, numero) {
    const n = numero || telWhatsApp(p.phone);
    if (n) return h('a', { class: 'cn-btn primary', href: `https://wa.me/${n}`, target: '_blank', rel: 'noopener' }, icon('wa', 18), 'Escribirle por WhatsApp');
    return numero === '' ? h('p', { class: 'cn-muted' }, 'Todavía no tiene un WhatsApp anotado.') : null;
  }
  /** Qué dirige cada voz y en qué tono: sale de los servicios. */
  function canta(p) {
    const c = loQueCanta(store.setlists(), p.id).filter((x) => store.song(x.songId)), n = store.settings().notation;
    if (!c.length) return [];
    return [h('h3', { class: 'cn-h3' }, p.id === store.settings().yo ? 'Lo que canto' : 'Lo que canta'), h('div', { class: 'cn-list' }, c.slice(0, 8).map((x) => h('button', { class: 'cn-rowbtn cn-canta', onclick: () => app.nav(`/song/${x.songId}`) },
      h('div', {}, h('b', {}, store.song(x.songId).title || 'Sin título'), h('small', {}, x.veces === 1 ? '1 vez' : `${x.veces} veces`)), x.key ? h('span', { class: 'cn-keybadge' }, formatKey(x.key, n)) : null)))];
  }
  draw(); app.onCleanup(store.on(draw));
  // El número no se escribe en la ficha: solo llega, con una cuenta aceptada, para abrir el chat.
  // Se pide al entrar, para que el toque abra WhatsApp directo (iPhone bloquea lo que se abre después de esperar).
  if (!propia && id !== store.settings().yo && app.cuenta?.sesion()) app.cuenta.numeroDe(id).then((n) => { numero = n || ''; draw(); }, () => {});
  const editar = iconBtn('edit', propia ? 'Editar mi perfil' : 'Editar ficha', () => (propia || quien()?.id === store.settings().yo ? app.nav('/perfil') : personSheet(app, quien())));
  const top = propia ? brandHeader('Yo', '', h('div', { class: 'cn-row tight' }, editar, iconBtn('gear', 'Ajustes', () => app.nav('/settings'))))
    : h('header', { class: 'cn-top' }, iconBtn('back', 'Equipo', () => (app.anterior ? history.back() : app.nav('/team'))), h('div', { class: 'cn-titlewrap' }), quien().id === store.settings().yo || puedeCorregir(app, quien()) ? editar : null);
  return h('div', { class: 'cn-view' }, top, h('div', { class: 'cn-scroll' }, page));
}

function sinYo(app) {
  const { store } = app, cuentas = app.cuenta && !app.cuenta.sesion();
  return h('div', { class: 'cn-view' }, brandHeader('Yo', '', iconBtn('gear', 'Ajustes', () => app.nav('/settings'))), h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page cn-stack' },
    h('p', { class: 'cn-entrada' }, 'Crea tu perfil y la app te guarda el lugar: tus turnos, tus partituras, lo que ya serviste y los videos de tu parte.'),
    h('button', { class: 'cn-btn primary', onclick: () => app.nav('/crear') }, 'Crear mi cuenta'),
    cuentas ? h('button', { class: 'cn-btn', onclick: () => app.nav('/ingresar') }, 'Ya tengo cuenta') : null,
    store.people().length ? h('button', { class: 'cn-btn cn-texto', onclick: () => app.nav('/entrar') }, 'Ya estoy en el equipo: elegir mi nombre') : null)));
}
