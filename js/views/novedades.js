// «Qué ha pasado»: lo que cada uno hizo en las canciones y los servicios.
import { h, icon, iconBtn } from '../ui.js';
import { novedades, sinVer, cuando, paraMi } from '../memoria.js';
import { avatar } from './persona.js';
import { corto } from '../roles.js';

export const lista = (store) => novedades(store.songs(), store.setlists());
/** Lo que hicieron otros desde la última vez que se abrió «Qué ha pasado». */
/** Un teléfono recién instalado no amanece con meses de cosas «sin ver»: cuenta como mucho dos semanas. */
const vistoDesde = (store) => Math.max(store.settings().vistoHasta || 0, Date.now() - 14 * 86400000);
export const nuevas = (store) => sinVer(lista(store), vistoDesde(store), store.settings().yo || '');

export const nombreDe = (store, p) => (p && p === store.settings().yo ? 'Tú' : (store.person(p) && corto(store.person(p), store.people())) || 'Alguien');
/** «Tú confirmaste»: en primera persona las frases van conjugadas. */
const TU = [[/^confirmó que va/, 'confirmaste que vas'], [/^avisó que no puede/, 'avisaste que no puedes'], [/^se anotó/, 'te anotaste'], [/^salió del equipo/, 'saliste del equipo'], [/^ahora va/, 'ahora vas'],
  [/^cambió/, 'cambiaste'], [/^puso/, 'pusiste'], [/^agregó/, 'agregaste'], [/^quitó/, 'quitaste'], [/^creó/, 'creaste'], [/^convocó/, 'convocaste'], [/^marcó/, 'marcaste'], [/^ordenó/, 'ordenaste'], [/^copió/, 'copiaste'], [/^volvió/, 'volviste'], [/^ya ensayó/, 'ya ensayaste'], [/^recuperó/, 'recuperaste'], [/^corrigió/, 'corregiste'], [/^grabó/, 'grabaste'], [/^subió/, 'subiste'], [/^armó/, 'armaste']];
export function frase(store, e) {
  const quien = nombreDe(store, e.p);
  return [quien, quien === 'Tú' ? TU.reduce((t, [de, a]) => t.replace(de, a), e.q) : paraMi(e.q, store.yo()?.name)];
}
/** Primero lo que habla de mí; si no hay, lo último. */
export function destacada(store, lista) {
  const yo = store.yo();
  return lista.find((e) => yo && paraMi(e.q, yo.name) !== e.q) || lista[0];
}

/** Una anotación: quién, qué, dónde y cuándo. */
export function filaNovedad(app, e, { sinLugar = false, nueva = false } = {}) {
  const { store } = app, [quien, que] = frase(store, e);
  const lugar = sinLugar ? '' : [e.titulo, e.fecha ? new Date(`${e.fecha}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '') : ''].filter(Boolean).join(' · ');
  const contenido = [avatar(store.person(e.p)), h('div', {}, h('p', {}, h('b', {}, quien), ` ${que}`), h('small', {}, [lugar, cuando(e.a)].filter(Boolean).join(' · '))), nueva ? h('i', { class: 'cn-punto', title: 'Nuevo' }) : null];
  return sinLugar ? h('div', { class: 'cn-novedad' }, ...contenido.filter(Boolean))
    : h('button', { class: 'cn-novedad', onclick: () => app.nav(e.tipo === 'song' ? `/song/${e.id}` : `/set/${e.id}`) }, ...contenido.filter(Boolean));
}

export function novedadesView(app) {
  const { store } = app, page = h('div', { class: 'cn-page' });
  const desde = vistoDesde(store); // lo que estaba sin ver al entrar sigue marcado mientras se mira
  let filtro = '';
  const dia = (t) => {
    const d = new Date(t), hoy = new Date(), ayer = new Date(Date.now() - 86400000);
    if (d.toDateString() === hoy.toDateString()) return 'Hoy';
    if (d.toDateString() === ayer.toDateString()) return 'Ayer';
    return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  function draw() {
    const yo = store.settings().yo, nombre = store.yo()?.name, registro = lista(store);
    const sobreMi = (e) => !!nombre && e.p !== yo && paraMi(e.q, nombre) !== e.q;
    const hayMias = registro.some(sobreMi);
    if (filtro === 'mi' && !hayMias) filtro = '';
    const todas = registro.filter((e) => (filtro === 'hice' ? e.p === yo : filtro === 'mi' ? sobreMi(e) : true));
    const filas = [];
    let antes = '';
    for (const e of todas) {
      const d = dia(e.a); if (d !== antes) { antes = d; filas.push(h('h4', { class: 'cn-h4' }, d)); }
      filas.push(filaNovedad(app, e, { nueva: e.a > desde && e.p !== yo }));
    }
    page.replaceChildren(...[
      yo ? h('div', { class: 'cn-chips cn-filtro' }, [['', 'Todo'], hayMias ? ['mi', 'Sobre mí'] : null, ['hice', 'Lo que hice']].filter(Boolean).map(([v, l]) => h('button', { class: 'cn-pill' + (filtro === v ? ' on' : ''), 'aria-pressed': String(filtro === v), onclick: () => { filtro = v; draw(); } }, l))) : null,
      filas.length ? h('div', { class: 'cn-list' }, filas) : h('div', { class: 'cn-empty' }, icon('bell', 40), h('h3', {}, filtro === 'hice' ? 'Aún no has hecho cambios' : 'Todavía no hay nada'), h('p', {}, 'Aquí queda quién confirmó, quién cambió un tono, qué canciones se agregaron y más.')),
    ].filter(Boolean));
  }
  const visto = () => { const n = lista(store)[0]?.a || 0; if (n > (store.settings().vistoHasta || 0)) store.setSetting('vistoHasta', n); };
  draw(); app.onCleanup(store.on(draw)); app.onCleanup(visto); visto(); // verlo ya cuenta, aunque se cierre la app aquí
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior !== undefined ? history.back() : app.nav('/'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Qué ha pasado'))), h('div', { class: 'cn-scroll' }, page));
}
