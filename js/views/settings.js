import { afinadorSheet } from './afinador.js';
import { h, icon, segmented, toggle, download } from '../ui.js';
import { importFiles } from './import.js';
import { sampleSongs } from '../seed.js';
import { brandHeader } from './library.js';
import { localISO } from '../dates.js';
import { decodeShare } from '../store.js';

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
      sect('Afinador', h('p', { class: 'cn-muted' }, 'Para guitarra, bajo o cualquier instrumento. También está dentro de cada canción, en el botón del metrónomo.'), h('button', { class: 'cn-btn', onclick: () => afinadorSheet(app) }, icon('mic', 18), 'Abrir afinador')),
      app.sync ? sect('Cancionero compartido', h('p', { class: 'cn-muted' }, 'Las canciones y los servicios son los mismos en todos los teléfonos: lo que cambies o borres aquí cambia para todo el equipo. Los músicos y sus teléfonos quedan solo en este.'), syncBox(app)) : null,
      sect('Respaldo y traspaso', h('p', { class: 'cn-muted' }, 'Descarga un respaldo para guardar una copia de todo. La app funciona sin internet y se pone al día cuando vuelve.'),
        h('div', { class: 'cn-row wrap' },
          h('button', { class: 'cn-btn primary', onclick: () => download(`cancionero-filadelfia-${localISO()}.json`, JSON.stringify(store.exportAll(), null, 2), 'application/json') }, icon('download', 18), 'Descargar respaldo'),
          h('button', { class: 'cn-btn', onclick: () => file.click() }, icon('upload', 18), 'Importar archivos'), file)),
      sect('Importar con enlace', h('p', { class: 'cn-muted' }, 'La app instalada y Safari guardan datos por separado. Si te pasaron un enlace de canciones, pégalo aquí para importarlo dentro de esta app.'),
        linkBox(app)),
      sect('Datos', h('div', { class: 'cn-row wrap' },
        h('button', { class: 'cn-btn', onclick: () => { sampleSongs().forEach((x) => store.saveSong(x)); app.toast('Ejemplos agregados'); } }, 'Cargar canciones de ejemplo'),
        h('button', { class: 'cn-btn danger', onclick: async () => { if (await app.confirm({ title: 'Borrar todo', text: app.sync ? (store.pending().length ? `Ojo: hay ${store.pending().length} cambio(s) que aún no se suben y se perderían. Conéctate a internet antes. ` : '') + 'Se vacía solo este teléfono, incluido el equipo. Las canciones y servicios compartidos vuelven a bajar.' : 'Se eliminarán canciones, servicios y equipo de este dispositivo. Descarga un respaldo antes si lo necesitas.', ok: 'Borrar todo', danger: true })) { store.clearAll(); app.sync?.schedule(0); app.toast('Cancionero vaciado'); } } }, 'Borrar todo'))),
      sect('Acerca de', h('img', { class: 'cn-church', src: new URL('../../assets/logo.svg', import.meta.url).href, alt: 'Iglesia Bautista Filadelfia' }),
        h('p', { class: 'cn-muted' }, 'Cancionero del equipo de alabanza. Funciona sin internet una vez abierta. Pensada para integrarse después en la app de la iglesia (ver docs/INTEGRACION.md). Versión 1.4.')))));
}

function syncBox(app) {
  const line = h('p', { role: 'status' });
  const show = ({ state, at }) => {
    const n = app.store.pending().length;
    const hora = at ? at.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : '';
    line.textContent = state === 'sync' ? 'Sincronizando…'
      : state === 'error' ? `Sin conexión con la base. ${n ? `${n} cambio(s) se subirán solos.` : 'Lo tuyo está guardado aquí.'}`
      : at ? `Al día (${hora}).` : 'Aún no se sincroniza.';
  };
  show(app.sync.status);
  app.onCleanup(app.sync.on(show));
  return h('div', { class: 'cn-stack' }, line, h('button', { class: 'cn-btn', onclick: () => app.sync.now() }, 'Sincronizar ahora'));
}

function linkBox(app) {
  const box = h('textarea', { rows: 3, placeholder: 'Pega aquí el enlace…', 'aria-label': 'Enlace de importación' });
  const go = async () => {
    const raw = box.value.trim();
    const code = raw.includes('/import/') ? raw.split('/import/')[1] : raw.replace(/^#?\/?import\//, '');
    if (!code) { app.toast('Pega primero el enlace'); return; }
    try {
      const b = await decodeShare(code.trim());
      if (b.kind !== 'cancionero') throw new Error('x');
      const r = app.store.importBundle(b, 'merge');
      box.value = '';
      app.toast(`Importado: ${r.songs} canción(es)`);
      app.nav('/');
    } catch { app.toast('El enlace no es válido o está incompleto'); }
  };
  return h('div', { class: 'cn-stack' }, box, h('button', { class: 'cn-btn primary', onclick: go }, icon('download', 18), 'Importar'));
}
