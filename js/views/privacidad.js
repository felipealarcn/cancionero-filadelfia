// El aviso de privacidad: se lee antes de crear la cuenta y desde Ajustes.
import { h, iconBtn, sheet } from '../ui.js';

const PARTES = [
  ['Quién está a cargo', ['La Iglesia Bautista Filadelfia. Para cualquier duda o petición sobre tus datos, habla con quien lidera el ministerio de alabanza.']],
  ['Qué guardamos y quién lo ve', [
    'Nombre, en qué sirves y foto (la foto es opcional): lo ve el equipo aceptado.',
    'Los domingos que puedes y tus respuestas «Voy» o «No puedo»: los ve el equipo aceptado.',
    'Tu WhatsApp: el equipo aceptado puede usarlo para escribirte.',
    'Tu correo y contraseña: sirven para entrar. El correo lo ves tú y quien administra la app; la contraseña se guarda cifrada.',
    'Los cambios que haces en canciones, tonos y turnos: el equipo aceptado puede verlos.',
    'Audios y partituras que subas: el equipo. Quien tenga el enlace directo de un archivo puede abrirlo.',
    'No vendemos ni entregamos tus datos para publicidad.']],
  ['Dónde están', ['En los servidores de Supabase, en São Paulo (Brasil), y una copia en el teléfono de cada integrante para que la app funcione sin señal.']],
  ['Datos sensibles', ['Participar en un ministerio de la iglesia muestra tu fe, y la ley chilena trata las creencias religiosas como un dato sensible. Por eso te pedimos aceptar este aviso antes de crear tu cuenta.']],
  ['Cuánto tiempo', ['Mientras sirvas en el ministerio. Al eliminar tu cuenta se borran tu correo, tu contraseña y tu número, y puedes pedir que se borre también tu ficha (nombre, foto y disponibilidad). Tu nombre puede seguir en el registro de cambios y en los respaldos.']],
  ['Tus derechos', ['Puedes pedir ver tus datos, corregirlos, borrarlos, oponerte a un uso o recibir una copia, y retirar tu aceptación cuando quieras (Ley 19.628, actualizada por la Ley 21.719).']],
];

const cuerpo = () => PARTES.flatMap(([t, l]) => [h('h3', { class: 'cn-h3' }, t), ...l.map((x) => h('p', {}, x))]);
export function privacidadView(app) {
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior !== null && app.anterior !== undefined ? history.back() : app.nav('/'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Privacidad'))),
    h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page cn-stack' }, ...cuerpo())));
}

/** La casilla del registro. `acepta` guarda si quedó marcada. */
export function casillaPrivacidad(app, d) {
  return h('div', { class: 'cn-stack cn-acepto' },
    h('label', { class: 'cn-casilla' }, h('input', { type: 'checkbox', checked: !!d.acepta, onchange: (e) => { d.acepta = e.target.checked; } }),
      h('span', {}, 'Leí el aviso de privacidad y acepto que la iglesia guarde estos datos para organizar el ministerio.')),
    h('button', { type: 'button', class: 'cn-btn cn-texto', onclick: () => sheet(app.root, { title: 'Privacidad', wide: true, content: h('div', { class: 'cn-stack' }, ...cuerpo()) }) }, 'Leer el aviso'));
}
