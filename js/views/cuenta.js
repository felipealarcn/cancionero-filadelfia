// Crear la cuenta, entrar, el número propio y aceptar a los demás.
import { desactivar } from '../avisos.js';
import { h, icon, sheet, field, toggle, compartir } from '../ui.js';
import { telWhatsApp } from '../telefono.js';
import { textoDeError, AREAS, cargoDe } from '../cuenta.js';
import { CASA, nombreDe, lista as misEspacios } from '../espacio.js';
import { irA } from './acceso.js';

const numeroOk = (n) => /^[0-9]{10,15}$/.test(n);
/** 56912345678 → +56 9 1234 5678 */
const bonito = (n) => (/^569\d{8}$/.test(n) ? `+56 9 ${n.slice(3, 7)} ${n.slice(7)}` : `+${n}`);
/** Hace algo en la red con el botón esperando; si falla, lo dice y se puede volver a tocar. */
async function esperar(app, btn, texto, fn) {
  if (btn.disabled) return; const antes = btn.textContent; btn.disabled = true; btn.textContent = texto;
  try { return await fn(); } catch (e) { app.toast(textoDeError(e)); } finally { btn.disabled = false; btn.textContent = antes; }
}
/** La base solo acepta el número de una persona que ya conoce: primero se sube la ficha. */
async function guardarNumero(app, n) {
  const p = app.store.yo(); if (!p.updatedAt) app.store.savePerson(p);
  await app.sync?.now();
  return app.cuenta.guardar(p.id, n);
}

function claveSheet(app) {
  let clave = '';
  const input = h('input', { type: 'password', autocomplete: 'new-password', autocapitalize: 'none', maxlength: 72, oninput: (e) => { clave = e.target.value; } });
  const btn = h('button', { type: 'submit', class: 'cn-btn primary' }, 'Guardar contraseña');
  const s = sheet(app.root, { title: 'Cambiar contraseña', content: h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (clave.length < 8) { app.toast('La contraseña necesita al menos 8 letras o números'); return; }
    esperar(app, btn, 'Guardando…', async () => { await app.cuenta.cambiarClave(clave); s.close(); app.toast('Contraseña cambiada'); });
  } }, field('Contraseña nueva', input, 'Al menos 8. Guárdala bien: la app no puede mandarte otra por correo.'), toggle('Ver la contraseña', false, (v) => { input.type = v ? 'text' : 'password'; }), btn) });
}

function numeroSheet(app, m, alGuardar) {
  const input = h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: m?.numero ? bonito(m.numero) : '', placeholder: '9 1234 5678' });
  const btn = h('button', { type: 'submit', class: 'cn-btn primary' }, 'Guardar número');
  const s = sheet(app.root, { title: 'Tu WhatsApp', content: h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => {
    e.preventDefault(); const n = telWhatsApp(input.value); if (!numeroOk(n)) { app.toast('Revisa el número: faltan o sobran dígitos'); return; }
    esperar(app, btn, 'Guardando…', async () => { const r = await guardarNumero(app, n); s.close(); app.toast('Número guardado'); alGuardar(r); });
  } }, field('Número', input, 'Solo lo usan las cuentas aceptadas, desde un servicio en que te toca.'), btn) });
}

/** Eliminar la cuenta y, si se pide, también la ficha. */
function eliminarSheet(app, admin, listo) {
  let ficha = false;
  const { cuenta, store } = app;
  const btn = h('button', { class: 'cn-btn danger', onclick: () => esperar(app, btn, 'Eliminando…', async () => {
    const p = store.yo();
    if (ficha && p) {
      const hoy = new Date().toLocaleDateString('en-CA');
      store.setlists().filter((l) => l.date >= hoy && store.turno(l, p.id)).forEach((l) => store.quitarTurno(l, p.id));
      await app.sync?.now();
      await cuenta.borrarFicha();
    }
    await cuenta.borrar();
    if (ficha) store.setSetting('yo', '');
    s.close(); app.toast('Cuenta eliminada'); listo();
  }) }, 'Eliminar');
  const s = sheet(app.root, { title: 'Eliminar mi cuenta', content: h('div', { class: 'cn-stack' },
    h('p', {}, `Se borran tu correo, tu contraseña y tu número.${admin ? ' Eres el administrador: el equipo quedará sin nadie que acepte cuentas.' : ''}`),
    toggle('Borrar también mi ficha', false, (v) => { ficha = v; }),
    h('p', { class: 'cn-muted' }, 'La ficha es tu nombre, foto y domingos. En los cultos pasados quedarás como «Antiguo integrante».'),
    h('div', { class: 'cn-row cn-mitades cn-pie' }, h('button', { class: 'cn-btn', onclick: () => s.close() }, 'Cancelar'), btn)) });
}

function claveLista(app, nombre, clave) {
  sheet(app.root, { title: `Contraseña de ${nombre}`, content: h('div', { class: 'cn-stack' },
    h('p', { class: 'cn-clave' }, clave),
    h('p', { class: 'cn-muted' }, 'Se muestra una sola vez. Que entre con ella y la cambie en «Yo», «Cambiar contraseña».'),
    h('button', { class: 'cn-btn primary', onclick: () => compartir(app, { text: `Tu contraseña provisoria de la app de alabanza: ${clave}\nEntra con ella y cámbiala en «Yo».` }, 'Mensaje copiado') }, icon('share', 18), 'Enviársela')) });
}

/** Las cuentas del equipo. En Filadelfia solo el administrador acepta y borra; el líder del ministerio además nombra líderes. */
function equipoSheet(app, principal) {
  let jefe = false; // el administrador puede además nombrar líder de todo el espacio
  const casa = app.espacio === CASA, cargos = casa ? AREAS : { ministerio: `Líder de ${nombreDe(app.espacio)}` };
  const lista = h('div', { class: 'cn-list' }, h('p', { class: 'cn-muted' }, 'Cargando…'));
  const nombrar = (x) => h('select', { 'aria-label': `Cargo de ${x.nombre}`, onchange: async (e) => {
    const area = e.target.value;
    try { app.toast(await app.cuenta.nombrar(x.cuenta, area) ? (area ? `${x.nombre}: ${cargos[area]}` : `${x.nombre} quedó sin cargo`) : 'No se pudo'); app.lideres = null; }
    catch (err) { app.toast(textoDeError(err)); }
    traer();
  } }, h('option', { value: '' }, 'Sin cargo'), [...(jefe ? ['ministerio'] : []), ...(casa ? ['multimedia', 'musicos', 'voces'] : [])].map((a) => h('option', { value: a, selected: (x.lider ? 'ministerio' : x.area) === a }, cargos[a])));
  async function traer() {
    try {
      const l = await app.cuenta.equipo();
      jefe = !!(await app.cuenta.soyAdmin?.().catch(() => false));
      const yo = (await app.cuenta.mia().catch(() => null))?.persona;
      lista.replaceChildren(...[principal ? h('p', { class: 'cn-muted' }, casa ? 'Elige quién lidera multimedia (proyección y sonido), músicos y voces. Primero cada uno crea su cuenta y el administrador la acepta.' : `Elige quién lidera ${nombreDe(app.espacio)}. Primero cada uno crea su cuenta y la aceptas.`) : null,
        ...l.map((x) => h('div', { class: 'cn-cargo' },
          h('div', {}, h('b', {}, x.nombre), (x.lider && !jefe) || (x.area && !principal) ? h('small', { class: 'cn-muted' }, cargos[x.lider ? 'ministerio' : x.area]) : null),
          (principal && !x.lider) || (jefe && x.persona !== yo) ? h('div', { class: 'cn-row' }, casa || jefe ? nombrar(x) : null, casa && !jefe ? null : h('button', { class: 'cn-btn sm danger', onclick: async (e) => {
            if (!(await app.confirm({ title: `Borrar la cuenta de ${x.nombre}`, text: 'Se borran su correo, su contraseña y su número. Su ficha y sus turnos siguen. Puede crear la cuenta otra vez.', ok: 'Borrar', danger: true }))) return;
            esperar(app, e.target, '…', async () => { app.toast(await app.cuenta.quitar(x.cuenta) ? 'Cuenta borrada' : 'No se pudo borrar'); traer(); });
          } }, 'Borrar'), jefe && x.persona !== yo ? h('button', { class: 'cn-btn sm', onclick: async (e) => {
            if (!(await app.confirm({ title: `Contraseña para ${x.nombre}`, text: 'La anterior deja de servir. Pásale la nueva solo a esa persona.', ok: 'Crear' }))) return;
            esperar(app, e.target, '…', async () => claveLista(app, x.nombre, await app.cuenta.claveProvisoria(x.cuenta)));
          } }, 'Clave') : null) : null))].filter(Boolean));
    } catch (e) { lista.replaceChildren(h('p', { class: 'cn-muted' }, textoDeError(e)), h('button', { class: 'cn-btn', onclick: traer }, 'Reintentar')); }
  }
  sheet(app.root, { title: 'Cuentas del equipo', content: lista });
  traer();
}

/** Lo de la cuenta en la pestaña «Yo». `alSaber` recibe la cuenta para mostrar su estado junto al nombre. */
export function cuentaBox(app, alSaber = () => {}) {
  let admin = false, otros = [];
  const { cuenta, store } = app, caja = h('div', { class: 'cn-stack cn-micuenta' }), titulo = h('h3', { class: 'cn-h3' }, 'Cuenta');
  const texto = (t) => h('p', { class: 'cn-muted' }, t);
  const fila = (ic, label, valor, fn, cls = '') => h(fn ? 'button' : 'div', { class: 'cn-opcion ' + cls, ...(fn ? { onclick: fn, type: 'button' } : {}) }, icon(ic, 20), h('div', {}, h('b', {}, label), valor ? h('small', {}, valor) : null), fn ? icon('chevR', 18) : null);
  function pintar(m, piden = []) {
    alSaber(m); app.cargo = null;
    const responder = (x, si) => async (e) => {
      if (si && !(await app.confirm({ title: `Aceptar a ${x.nombre}`, text: `Pregúntale antes si creó la cuenta: cualquiera puede decir que es ${x.nombre}. Al aceptarla podrá escribirles a quienes sirven en cada servicio.`, ok: 'Aceptar' }))) return;
      esperar(app, e.target, '…', async () => { const ok = await cuenta.responder(x.cuenta, si); app.piden = null; app.toast(ok ? (si ? 'Cuenta aceptada' : 'Solicitud quitada') : 'No se pudo: esa persona ya tiene cuenta, o ya la respondieron'); traer(); });
    };
    caja.replaceChildren(...[
      piden.length ? h('div', { class: 'cn-grupo' }, h('b', { class: 'cn-piden' }, 'Piden entrar'), ...piden.map((x) => h('div', { class: 'cn-miturno' }, h('span', {}, x.nombre), h('div', { class: 'cn-row' }, h('button', { class: 'cn-btn sm', onclick: responder(x, false) }, 'Rechazar'), h('button', { class: 'cn-btn sm primary', onclick: responder(x, true) }, 'Aceptar'))))) : null,
      otros.length ? h('div', { class: 'cn-grupo' }, ...otros.map((x) => fila('users', `Entrar a ${x.nombre}`, 'Pide entrar a ese grupo', () => irA(app, x.id)))) : null,
      admin ? h('div', { class: 'cn-grupo' }, fila('gear', 'Administrar la app', 'Espacios: abrir, cerrar, fechas e invitaciones', () => app.nav('/admin'))) : null,
      h('div', { class: 'cn-grupo' },
        fila('user', 'Correo', cuenta.sesion()?.correo, null),
        fila('users', 'WhatsApp', m?.numero && m.persona === store.settings().yo ? bonito(m.numero) : 'Falta: tócalo para agregarlo', () => numeroSheet(app, m, () => traer())),
        (app.espacio === CASA ? m?.lider || admin : cargoDe(m) || admin) ? fila('users', 'Cuentas del equipo', admin || (m?.lider && app.espacio !== CASA) ? 'Aceptar, nombrar líderes y borrar' : app.espacio === CASA ? 'Nombrar líderes' : 'Aceptar cuentas nuevas', () => equipoSheet(app, !!m?.lider || admin)) : null,
        fila('gear', 'Cambiar contraseña', '', () => claveSheet(app))),
      h('div', { class: 'cn-grupo' },
        fila('back', 'Cerrar sesión', '', () => { desactivar().catch(() => {}); cuenta.salir(); app.alSalir?.(); sin(); }),
        fila('trash', 'Eliminar mi cuenta', admin ? 'Eres el administrador: nadie más podría aceptar cuentas' : '', () => eliminarSheet(app, admin, sin), 'danger'))].filter(Boolean));
  }
  /** Desde «Javier pide entrar» se llega a la solicitud, no a la mitad de la pantalla. */
  function mostrarPiden() {
    if (!app.verPiden) return; app.verPiden = false;
    requestAnimationFrame(() => caja.querySelector('.cn-piden')?.scrollIntoView({ block: 'center' }));
  }
  function sin() {
    alSaber(null);
    caja.replaceChildren(texto('Con una cuenta entras desde cualquier teléfono y puedes escribirte con quienes sirven contigo.'),
      h('button', { class: 'cn-btn primary', onclick: () => app.nav('/crear') }, 'Crear mi cuenta'), h('button', { class: 'cn-btn', onclick: () => app.nav('/ingresar') }, 'Ya tengo cuenta'));
  }
  async function traer() {
    if (!cuenta.sesion()) { sin(); return; }
    try {
      const m = await cuenta.mia(); admin = !!(await cuenta.soyAdmin?.().catch(() => false));
      const tengo = new Set([...misEspacios().map((x) => x.espacio), app.espacio]);
      otros = m ? ((await cuenta.abiertos?.().catch(() => [])) || []).filter((x) => !tengo.has(x.id)) : [];
      pintar(m, cargoDe(m) || admin ? await cuenta.porAceptar() : []); mostrarPiden();
    }
    catch (e) {
      if (!cuenta.sesion()) { sin(); return; }
      caja.replaceChildren(texto(textoDeError(e)), h('button', { class: 'cn-btn', onclick: traer }, 'Reintentar'));
    }
  }
  caja.append(texto('Cargando…')); traer();
  // Al volver a la app se mira si ya lo aceptaron.
  const volver = () => { if (document.visibilityState === 'visible' && cuenta.sesion() && caja.isConnected && !app.root.querySelector('.cn-sheet')) traer(); };
  document.addEventListener('visibilitychange', volver); app.onCleanup(() => document.removeEventListener('visibilitychange', volver));
  return h('div', {}, titulo, caja);
}
