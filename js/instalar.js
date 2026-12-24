// Aviso para instalar la app en el teléfono. No aparece si ya está instalada, en un computador, o si se cerró antes.
import { h, icon, iconBtn, sheet, esIOS } from './ui.js';

let pedir = null; // Android: el navegador ofrece instalarla con un toque
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedir = e; });
  window.addEventListener('appinstalled', () => { pedir = null; document.querySelector('.cn-instalar')?.remove(); });
}

/** 'iphone', 'android' o '' si no corresponde avisar. */
export function donde({ ua, dedos = 0, instalada, cerrado }) {
  if (instalada || cerrado) return '';
  if (esIOS(ua, dedos)) return 'iphone';
  return /Android/.test(ua) ? 'android' : '';
}

export function avisoInstalar(app) {
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const tel = donde({ ua: navigator.userAgent, dedos: navigator.maxTouchPoints, instalada, cerrado: app.store.settings().sinAvisoInstalar });
  if (!tel) return null;
  const caja = h('div', { class: 'cn-mudanza cn-instalar' },
    h('button', { class: 'cn-itemmain', onclick: async () => {
      if (!pedir) { pasos(app, tel); return; }
      const p = pedir; pedir = null; p.prompt();
      if ((await p.userChoice)?.outcome === 'accepted') caja.remove();
    } }, h('b', {}, 'Instala la app'), h('small', {}, 'Abre con un toque y sin internet')),
    iconBtn('x', 'No mostrar más', () => { app.store.setSetting('sinAvisoInstalar', true); caja.remove(); }, 'suave'));
  return caja;
}

function pasos(app, tel) {
  const lista = tel === 'iphone'
    ? [['Toca Compartir', 'El cuadrado con la flecha hacia arriba, en Safari.'], ['Elige «Agregar a Inicio»', 'Está más abajo en la lista.'], ['Toca «Agregar»', 'Desde ahora ábrela con el ícono del micrófono.']]
    : [['Abre el menú del navegador', 'Los tres puntos, arriba a la derecha.'], ['Elige «Instalar app»', 'En algunos teléfonos dice «Agregar a pantalla principal».'], ['Confirma', 'Desde ahora ábrela con el ícono del micrófono.']];
  sheet(app.root, { title: 'Instala la app', content: h('ol', { class: 'cn-pasos' }, lista.map(([t, d], i) => h('li', {}, h('span', { class: 'cn-paso', 'aria-hidden': 'true' }, String(i + 1)), h('div', {}, h('b', {}, t), h('p', { class: 'cn-muted' }, d))))) });
}
