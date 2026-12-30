import { afinadorSheet } from './afinador.js';
import { desactivar } from '../avisos.js';
import { h, icon, iconBtn, segmented, sheet, toggle, download, cuantos } from '../ui.js';
import { importFiles, textoImportado } from './import.js';
import { sampleSongs } from '../seed.js';
import { localISO } from '../dates.js';
import { decodeShare } from '../store.js';
import { ayudaSheet } from './ayuda.js';

export function settingsView(app) {
  const { store } = app;
  const s = () => store.settings();
  const file = h('input', { type: 'file', accept: '.pdf,application/pdf,.json,.cho,.chordpro,.pro,.crd,.txt', multiple: true, hidden: true, onchange: async (e) => { await importFiles(app, [...e.target.files]); e.target.value = ''; } });
  const sect = (t, ...c) => h('section', { class: 'cn-card cn-ajuste' }, h('h3', {}, t), ...c);
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior ? history.back() : app.nav('/yo'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Ajustes'))),
    h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page' },
      h('button', { class: 'cn-btn cn-ayudabtn', onclick: () => ayudaSheet(app) }, '¿Cómo se usa la app?'),
      h('button', { class: 'cn-btn cn-texto', onclick: () => app.nav('/privacidad') }, 'Aviso de privacidad'),
      sect('Cómo se ve', h('div', { class: 'cn-stack' },
        h('div', {}, h('b', {}, 'Leer los acordes en'), segmented([['abc', 'C D E'], ['latin', 'Do Re Mi']], s().notation, (v) => store.setSetting('notation', v))),
        h('div', {}, h('b', {}, 'Tema'), segmented([['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], s().theme, (v) => { store.setSetting('theme', v); app.applyTheme(); }), h('p', { class: 'cn-muted', style: 'margin:2px 0 0;font-size:14px;flex-basis:100%' }, 'El oscuro cansa menos la vista en el escenario.')),
        toggle('Mostrar acordes por defecto', s().showChords, (v) => store.setSetting('showChords', v)))),
      sect('Afinador', h('p', { class: 'cn-muted' }, 'Para guitarra, bajo o cualquier instrumento. También está dentro de cada canción, en el botón del metrónomo.'), h('button', { class: 'cn-btn', onclick: () => afinadorSheet(app) }, icon('mic', 18), 'Abrir afinador')),
      app.sync ? sect('Canciones compartidas', h('p', { class: 'cn-muted' }, 'Las canciones y los servicios son los mismos en todos los teléfonos: lo que cambies aquí cambia para todo el equipo. Eliminar pueden solo los líderes. También el equipo y sus turnos. Tu correo y tu número van aparte, en tu cuenta.'), syncBox(app)) : null,
      sect('Respaldo y traspaso', h('p', { class: 'cn-muted' }, 'Descarga un respaldo para guardar una copia de todo. La app funciona sin internet y se pone al día cuando vuelve.'),
        h('div', { class: 'cn-row wrap' },
          h('button', { class: 'cn-btn', onclick: () => download(`alabanza-filadelfia-${localISO()}.json`, JSON.stringify(store.exportAll(), null, 2), 'application/json') }, icon('download', 18), 'Descargar respaldo'),
          h('button', { class: 'cn-btn', onclick: () => file.click() }, icon('upload', 18), 'Importar archivos'),
          h('button', { class: 'cn-btn', onclick: () => linkSheet(app) }, icon('link', 18), 'Importar con enlace'), file)),
      sect('Datos', h('div', { class: 'cn-row wrap' },
        store.songs().length ? null : h('button', { class: 'cn-btn', onclick: () => { sampleSongs().forEach((x) => store.saveSong(x)); app.toast('Ejemplos agregados'); } }, 'Cargar canciones de ejemplo'),
        h('button', { class: 'cn-btn danger', onclick: async () => { if (await app.confirm({ title: app.sync ? 'Vaciar este teléfono' : 'Borrar todo', text: app.sync ? (store.pending().length ? `Ojo: hay ${cuantos(store.pending().length, 'cambio', 'cambios')} sin subir y se perderían. Conéctate a internet antes. ` : '') + 'Las canciones y los servicios del equipo vuelven a bajar solos. Los números que anotaste y tus notas personales están solo aquí: descarga antes un respaldo. También se cierra tu cuenta en este teléfono.' : 'Se eliminarán canciones, servicios y equipo de este dispositivo. Descarga un respaldo antes si lo necesitas.', ok: app.sync ? 'Vaciar' : 'Borrar todo', danger: true })) { store.clearAll(); desactivar().catch(() => {}); app.cuenta?.salir(); app.sync?.schedule(0); app.toast('Datos borrados'); } } }, app.sync ? 'Vaciar este teléfono' : 'Borrar todo'))),
      sect('Acerca de', h('img', { class: 'cn-church', src: new URL('../../icons/icon-v4-192.png', import.meta.url).href, alt: 'Ministerio de Alabanza' }),
        h('p', { class: 'cn-muted' }, 'App del Ministerio de Alabanza de la Iglesia Bautista Filadelfia, La Florida. Funciona sin internet una vez abierta. Versión 17.0.')))));
}

function syncBox(app) {
  const line = h('p', { role: 'status' });
  const show = ({ state, at }) => {
    const n = app.store.pending().length;
    const hora = at ? at.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
    line.textContent = state === 'sync' ? 'Sincronizando…'
      : state === 'error' ? `Sin conexión con la base. ${n ? `${cuantos(n, 'cambio se subirá solo', 'cambios se subirán solos')}.` : 'Lo tuyo está guardado aquí.'}`
      : at ? `Al día (${hora}).` : 'Aún no se sincroniza.';
  };
  show(app.sync.status);
  app.onCleanup(app.sync.on(show));
  return h('div', { class: 'cn-stack' }, line, h('button', { class: 'cn-btn', onclick: () => app.sync.now() }, 'Sincronizar ahora'));
}

function linkSheet(app) {
  const box = h('textarea', { rows: 2, placeholder: 'Pega aquí el enlace…', 'aria-label': 'Enlace de importación' });
  const go = async () => {
    const raw = box.value.trim();
    const code = raw.includes('/import/') ? raw.split('/import/')[1] : raw.replace(/^#?\/?import\//, '');
    if (!code) { app.toast('Pega primero el enlace'); return; }
    try {
      const b = await decodeShare(code.trim());
      if (b.kind !== 'cancionero') throw new Error('x');
      const r = app.store.importBundle(b, 'merge');
      hoja.close();
      app.toast(textoImportado(r));
      app.nav('/');
    } catch { app.toast('El enlace no es válido o está incompleto'); }
  };
  const hoja = sheet(app.root, { title: 'Importar con enlace', content: h('div', { class: 'cn-stack' }, h('p', { class: 'cn-muted' }, 'Si te pasaron un enlace de canciones, pégalo aquí.'), box, h('button', { class: 'cn-btn primary', onclick: go }, 'Importar')) });
}
