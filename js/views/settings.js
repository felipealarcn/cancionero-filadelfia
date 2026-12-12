import { h, icon, segmented, toggle, download } from '../ui.js';
import { importFiles } from './import.js';
import { sampleSongs } from '../seed.js';
import { brandHeader } from './library.js';
import { localISO } from '../dates.js';

export function settingsView(app) {
  const { store } = app;
  const s = () => store.settings();
  const file = h('input', { type: 'file', accept: '.json,.cho,.chordpro,.pro,.crd,.txt', multiple: true, hidden: true, onchange: async (e) => { await importFiles(app, [...e.target.files]); e.target.value = ''; } });
  const sect = (t, ...c) => h('section', { class: 'cn-card' }, h('h3', {}, t), ...c);
  return h('div', { class: 'cn-view' }, brandHeader('Ajustes'),
    h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page' },
      sect('Cómo se ve', h('div', { class: 'cn-stack' },
        h('div', {}, h('b', {}, 'Notación de acordes'), segmented([['abc', 'C D E'], ['latin', 'Do Re Mi']], s().notation, (v) => store.setSetting('notation', v))),
        h('div', {}, h('b', {}, 'Tema'), segmented([['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], s().theme, (v) => { store.setSetting('theme', v); app.applyTheme(); }), h('p', { class: 'cn-muted', style: 'margin-top:6px;font-size:13px' }, 'El oscuro cansa menos la vista en el escenario.')),
        toggle('Mostrar acordes por defecto', s().showChords, (v) => store.setSetting('showChords', v)))),
      sect('Respaldo y traspaso', h('p', { class: 'cn-muted' }, 'Tus canciones viven en este dispositivo. Descarga un respaldo para guardarlas o pasarlas a otro teléfono; también puedes compartir una canción o un servicio con un enlace desde su menú.'),
        h('div', { class: 'cn-row wrap' },
          h('button', { class: 'cn-btn primary', onclick: () => download(`cancionero-filadelfia-${localISO()}.json`, JSON.stringify(store.exportAll(), null, 2), 'application/json') }, icon('download', 18), 'Descargar respaldo'),
          h('button', { class: 'cn-btn', onclick: () => file.click() }, icon('upload', 18), 'Importar archivos'), file)),
      sect('Datos', h('div', { class: 'cn-row wrap' },
        h('button', { class: 'cn-btn', onclick: () => { sampleSongs().forEach((x) => store.saveSong(x)); app.toast('Ejemplos agregados'); } }, 'Cargar canciones de ejemplo'),
        h('button', { class: 'cn-btn danger', onclick: async () => { if (await app.confirm({ title: 'Borrar todo', text: 'Se eliminarán canciones, servicios y equipo de este dispositivo. Descarga un respaldo antes si lo necesitas.', ok: 'Borrar todo', danger: true })) { store.clearAll(); app.toast('Cancionero vaciado'); } } }, 'Borrar todo'))),
      sect('Acerca de', h('img', { class: 'cn-church', src: new URL('../../assets/logo.svg', import.meta.url).href, alt: 'Iglesia Bautista Filadelfia' }),
        h('p', { class: 'cn-muted' }, 'Cancionero del equipo de alabanza. Funciona sin internet una vez abierta. Pensada para integrarse después en la app de la iglesia (ver docs/INTEGRACION.md). Versión 1.1.')))));
}
