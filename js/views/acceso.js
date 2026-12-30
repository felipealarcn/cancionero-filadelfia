// Lo que se ve en un espacio al que este teléfono todavía no puede entrar.
import { h, icon, field, compartir } from '../ui.js';
import { telWhatsApp } from '../telefono.js';
import { textoDeError } from '../cuenta.js';
import { CASA, nombreDe } from '../espacio.js';
import { elegirRoles } from './persona.js';
import { casillaPrivacidad } from './privacidad.js';

/** Quién acepta: en Filadelfia solo el administrador. */
const quien = (e) => (e === CASA ? 'el administrador' : 'un líder');
const logo = () => h('img', { class: 'cn-logo', src: new URL('../../icons/icon-v4-192.png', import.meta.url).href, alt: '' });
export const irA = (app, e, ruta = '/') => app.cambiarEspacio(e, ruta);

export function accesoView(app) {
  const { cuenta, store } = app, nombre = nombreDe(app.espacio);
  const page = h('div', { class: 'cn-page cn-alta cn-hola' });
  const texto = (t) => h('p', { class: 'cn-muted' }, t);
  const otra = () => (app.espacio !== CASA && app.tieneCasa() ? h('button', { class: 'cn-btn cn-texto', onclick: () => irA(app, CASA) }, `Ir a ${nombreDe(CASA)}`) : null);
  const poner = (...hijos) => page.replaceChildren(...[logo(), h('h2', {}, nombre), ...hijos, otra()].filter(Boolean));
  const revisar = async (e) => {
    const b = e.target; b.disabled = true; b.textContent = 'Revisando…';
    await app.sync?.now();
    if (page.isConnected) ver();
  };
  const salir = () => h('button', { class: 'cn-btn cn-texto', onclick: () => { cuenta.salir(); app.alSalir(); ver(); } }, 'Entrar con otra cuenta');

  function pedir(miNumero) {
    const d = { name: store.yo()?.name || app.miFicha()?.name || '', roles: [...(store.yo()?.roles || app.miFicha()?.roles || [])], numero: miNumero || '' };
    const btn = h('button', { type: 'submit', class: 'cn-btn primary' }, 'Pedir entrar');
    poner(texto(`Pide entrar y ${quien(app.espacio)} te acepta.`), h('form', { class: 'cn-stack', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); const n = telWhatsApp(d.numero); d.name = d.name.trim();
      if (!d.name) { app.toast('Escribe tu nombre'); return; }
      if (!d.roles.length) { app.toast('Marca en qué sirves'); return; }
      if (!/^[0-9]{10,15}$/.test(n)) { app.toast(d.numero?.trim() ? 'Revisa el número: faltan o sobran dígitos' : 'Falta tu WhatsApp: es obligatorio'); return; }
      if (!d.acepta) { app.toast('Marca que aceptas el aviso de privacidad'); return; }
      if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Enviando…';
      try { await app.pedirEntrar({ name: d.name, roles: d.roles, foto: app.miFicha()?.foto }, n); ver(); } catch (err) { app.toast(textoDeError(err)); btn.disabled = false; btn.textContent = 'Pedir entrar'; }
    } }, field('Nombre y apellido', h('input', { value: d.name, autocomplete: 'name', maxlength: 80, oninput: (e) => { d.name = e.target.value; } })),
      h('div', {}, h('b', {}, 'En qué sirvo'), elegirRoles(d.roles, (r) => { d.roles = r; })),
      field('Tu WhatsApp', h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: d.numero, placeholder: '9 1234 5678', oninput: (e) => { d.numero = e.target.value; } }), 'Obligatorio, para coordinar ensayos y cultos. Solo lo usan las cuentas aceptadas.'),
      casillaPrivacidad(app, d), btn), salir());
  }

  async function ver() {
    if (!cuenta) { poner(texto('Este espacio es solo para quienes tienen cuenta.')); return; }
    if (!cuenta.sesion()) {
      poner(texto(`Aquí se entra con cuenta. Créala una vez y ${quien(app.espacio)} la acepta.`), h('div', { class: 'cn-stack' },
        h('button', { class: 'cn-btn primary', onclick: () => app.nav('/crear') }, 'Crear mi cuenta'), h('button', { class: 'cn-btn', onclick: () => app.nav('/ingresar') }, 'Ya tengo cuenta')));
      return;
    }
    poner(texto('Cargando…'));
    try {
      const m = await cuenta.mia();
      if (!page.isConnected) return;
      if (!m) { const casa = app.espacio === CASA ? null : await cuenta.mia(CASA).catch(() => null); if (page.isConnected) pedir(casa?.numero); return; }
      poner(m.aprobada ? texto(`${nombre} está cerrado por ahora.`) : h('div', { class: 'cn-stack' }, h('h3', {}, 'Tu solicitud ya llegó'),
        texto(`La revisa una persona, ${quien(app.espacio)}: no es automático. Si te corre prisa, avísale. Cuando te acepte vas a ver las canciones, los servicios y el equipo.`),
        h('button', { class: 'cn-btn', onclick: () => compartir(app, { text: `Hola, soy ${store.yo()?.name || app.miFicha()?.name || ''}. Pedí entrar a la app de ${nombre}. ¿Me aceptas? Está en «Yo», «Piden entrar».` }, 'Mensaje copiado: pégalo en WhatsApp') }, icon('share', 18), 'Avisarle por mensaje')),
        h('button', { class: 'cn-btn primary', onclick: revisar }, icon('check', 18), 'Revisar de nuevo'), salir());
    } catch (e) { poner(texto(textoDeError(e)), h('button', { class: 'cn-btn', onclick: ver }, 'Reintentar'), salir()); }
  }
  ver();
  return h('div', { class: 'cn-view' }, h('div', { class: 'cn-scroll' }, page));
}
