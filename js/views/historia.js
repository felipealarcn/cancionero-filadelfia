// La historia de una canción: cuándo se cantó, en qué tono, quién la dirigió y quién la cambió.
import { h, sheet, cuantos, fmtDate } from '../ui.js';
import { vecesCantada, tonosPorVoz } from '../historial.js';
import { formatKey } from '../chords.js';
import { filaNovedad } from './novedades.js';
import { anotaciones, cuando } from '../memoria.js';
import { corto } from '../roles.js';

const corta = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');

export function historiaSheet(app, song) {
  const { store } = app, n = store.settings().notation;
  const veces = vecesCantada(store.setlists(), song.id), voces = tonosPorVoz(store.setlists(), song.id).filter((v) => store.person(v.pid));
  const log = anotaciones(song).reverse();
  const s = sheet(app.root, { title: 'Historia', wide: true, content: h('div', { class: 'cn-stack' },
    h('p', { class: 'cn-cuenta' }, h('span', {}, 'Cantada'), h('b', {}, String(veces.length)), h('span', {}, veces.length === 1 ? 'vez' : 'veces')),
    voces.length ? h('div', {}, h('b', {}, 'En qué tono la canta cada uno'), h('div', { class: 'cn-chips wrap' }, voces.map((v) => h('span', { class: 'cn-tag' }, `${corto(store.person(v.pid), store.people())}: ${formatKey(v.key, n)}`)))) : null,
    veces.length ? h('div', { class: 'cn-list' }, veces.slice(0, 12).map((v) => h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); app.nav(`/set/${v.l.id}`); } },
      h('div', {}, h('b', {}, corta(v.l.date)), h('small', {}, [v.l.name, v.key ? formatKey(v.key, n) : '', store.person(v.lead) ? `canta ${corto(store.person(v.lead), store.people())}` : ''].filter(Boolean).join(' · '))))))
      : h('p', { class: 'cn-muted' }, 'Todavía no se ha cantado en un servicio pasado.'),
    store.anteriores(song.id).length ? h('div', {}, h('b', {}, 'Cómo estaba antes'), h('p', { class: 'cn-muted' }, 'Se guarda antes de cada cambio de letra o acordes.'),
      store.anteriores(song.id).map((v, i) => h('details', { class: 'cn-version' }, h('summary', {}, store.person(v.p) ? `Antes del cambio de ${corto(store.person(v.p), store.people())} · ${cuando(v.a)}` : `Guardada ${cuando(v.a)}`),
        h('pre', {}, v.sections.map((x) => `${x.name}\n${x.text}`).join('\n\n')),
        h('button', { class: 'cn-btn sm', onclick: async () => {
          if (!(await app.confirm({ title: 'Recuperar esta versión', text: 'La letra y los acordes vuelven a como estaban, para todo el equipo. Lo de ahora queda guardado.', ok: 'Recuperar' }))) return;
          s.close(); if (store.recuperarVersion(song.id, i)) { app.sync?.schedule(0); app.toast('Versión recuperada'); app.recargar(); }
        } }, 'Recuperar')))) : null,
    log.length ? h('div', {}, h('b', {}, 'Cambios'), h('div', { class: 'cn-list' }, log.slice(0, 10).map((e) => filaNovedad(app, e, { sinLugar: true })))) : null) });
}
