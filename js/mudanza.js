// La app se mudó a la cuenta de la iglesia. La dirección anterior sigue funcionando y avisa, porque lo guardado
// solo en el teléfono (músicos, notas personales) no pasa solo de una dirección a otra.
import { h, icon, sheet, download } from './ui.js';
import { localISO } from './dates.js';

export const NUEVA = 'https://iglesia-filadelfia.github.io/cancionero-filadelfia/';
export const enDireccionVieja = (l = location) => l.hostname === 'felipealarcn.github.io';

/** La dirección que se comparte: siempre la nueva, aunque el enlace salga de la app anterior. */
export const direccion = (l = location) => (enDireccionVieja(l) ? NUEVA : l.href.split(/[?#]/)[0]);

export function avisoMudanza(app) {
  return h('button', { class: 'cn-mudanza', onclick: () => mudanzaSheet(app) },
    h('span', { class: 'cn-songinfo' }, h('b', {}, 'La app tiene una dirección nueva'), h('small', {}, 'Cámbiate en un minuto, sin perder nada')), icon('chevR', 18));
}

function mudanzaSheet(app) {
  const { store } = app;
  const paso = (n, titulo, texto, accion) => h('li', {}, h('span', { class: 'cn-paso', 'aria-hidden': 'true' }, String(n)), h('div', {}, h('b', {}, titulo), h('p', { class: 'cn-muted' }, texto), accion || null));
  sheet(app.root, { title: 'Dirección nueva', content: h('ol', { class: 'cn-pasos' },
    paso(1, 'Guarda lo tuyo', 'Un archivo con tus músicos, sus teléfonos y tus notas personales.', h('button', { class: 'cn-btn', onclick: () => download(`alabanza-filadelfia-${localISO()}.json`, JSON.stringify(store.exportAll()), 'application/json') }, icon('download', 18), 'Guardar archivo')),
    paso(2, 'Abre la app nueva', 'Agrégala a la pantalla de inicio, igual que esta. Las canciones y los servicios ya están ahí.', h('a', { class: 'cn-btn primary', href: NUEVA, target: '_blank', rel: 'noopener' }, 'Abrir la app nueva')),
    paso(3, 'Trae tu archivo', 'En la app nueva: Ajustes, Importar archivos. Después puedes borrar esta.')) });
}
