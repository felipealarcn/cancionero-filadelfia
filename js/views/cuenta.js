// Crear la cuenta, entrar, el número propio y aceptar a los demás.
import { h, sheet, field, toggle } from '../ui.js';
import { telWhatsApp } from '../telefono.js';
import { textoDeError } from '../cuenta.js';
import { serYo } from './persona.js';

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

export function cuentaSheet(app, { entrar = false, alEntrar } = {}) {
  const { store, cuenta } = app, d = { correo: '', clave: '', numero: '' }; let ver = false, modo = entrar || !store.yo() ? 'entrar' : 'crear';
  const caja = h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => { e.preventDefault(); seguir(); } });
  let btn;
  const campo = (k, label, attrs, hint) => field(label, h('input', { value: d[k], ...attrs, oninput: (e) => { d[k] = e.target.value; } }), hint);
  function pintar() {
    const crear = modo === 'crear';
    btn = h('button', { type: 'submit', class: 'cn-btn primary' }, crear ? 'Crear mi cuenta' : 'Entrar');
    caja.replaceChildren(...[
      h('p', { class: 'cn-muted' }, crear ? 'Con tu cuenta puedes escribirle a quienes sirven contigo, y ellos a ti, para coordinar ensayos y cultos.' : 'Con el correo y la contraseña de tu cuenta.'),
      campo('correo', 'Correo', { type: 'email', inputmode: 'email', autocomplete: 'username', autocapitalize: 'none', maxlength: 200 }, crear ? 'Solo lo ves tú.' : ''),
      campo('clave', 'Contraseña', { type: ver ? 'text' : 'password', 'data-clave': '', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', autocomplete: crear ? 'new-password' : 'current-password', maxlength: 72 }, crear ? 'Al menos 8 letras o números. Guárdala bien: la app no puede mandarte otra por correo.' : ''),
      toggle('Ver la contraseña', ver, (v) => { ver = v; caja.querySelector('[data-clave]').type = v ? 'text' : 'password'; }),
      crear ? campo('numero', 'Tu WhatsApp', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '9 1234 5678' }, 'Solo lo usan las cuentas aceptadas del equipo, desde un servicio en que te toca.') : null,
      btn,
      crear ? null : h('p', { class: 'cn-muted cn-olvido' }, '¿Olvidaste la contraseña? La app no manda correos: avísale a quien la administra para que borre tu cuenta y puedas crearla de nuevo.'),
      store.yo() ? h('button', { type: 'button', class: 'cn-btn cn-texto', onclick: () => { modo = crear ? 'entrar' : 'crear'; pintar(); } }, crear ? 'Ya tengo cuenta' : 'Crear una cuenta') : null].filter(Boolean));
  }
  async function seguir() {
    const n = telWhatsApp(d.numero), crear = modo === 'crear';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo.trim())) { app.toast('Revisa el correo'); return; }
    if (crear ? d.clave.length < 8 : !d.clave) { app.toast(crear ? 'La contraseña necesita al menos 8 letras o números' : 'Falta la contraseña'); return; }
    if (crear && !numeroOk(n)) { app.toast('Revisa el número: faltan o sobran dígitos'); return; }
    await esperar(app, btn, crear ? 'Creando…' : 'Entrando…', async () => {
      if (crear) {
        await cuenta.crear(d.correo, d.clave);
        try { await guardarNumero(app, n); } catch { app.toast('La cuenta quedó creada. Falta guardar tu número'); }
      } else {
        await cuenta.entrar(d.correo, d.clave);
        const m = await cuenta.mia();
        if (m && !store.person(m.persona)) await app.sync?.now();
        const p = m && store.person(m.persona), antes = store.yo();
        if (p) { serYo(app, p); if (antes && antes.id !== p.id) app.toast(`Este teléfono ahora es de ${p.name}`); }
        // Entró, pero la cuenta no dice quién es: que no parezca que no pasó nada.
        else if (!antes) app.toast('Entraste. Ahora toca tu nombre en la lista');
      }
      d.clave = ''; app.piden = null; s.close(); if (alEntrar) alEntrar(); else app.recargar();
    });
  }
  pintar();
  const s = sheet(app.root, { title: 'Tu cuenta', content: caja });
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

/** Lo de la cuenta en la pestaña «Yo». */
export function cuentaBox(app) {
  const { cuenta, store } = app, caja = h('div', { class: 'cn-stack cn-micuenta' }), titulo = h('h3', { class: 'cn-h3' }, 'Tu cuenta');
  const texto = (t) => h('p', { class: 'cn-muted' }, t);
  function pintar(m, piden = []) {
    const input = h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: m?.numero ? bonito(m.numero) : '', placeholder: '9 1234 5678' });
    const guardar = h('button', { class: 'cn-btn', onclick: () => {
      const n = telWhatsApp(input.value); if (!numeroOk(n)) { app.toast('Revisa el número: faltan o sobran dígitos'); return; }
      esperar(app, guardar, 'Guardando…', async () => { const r = await guardarNumero(app, n); app.toast('Número guardado'); pintar(r, piden); });
    } }, 'Guardar número');
    const responder = (x, si) => async (e) => {
      if (si && !(await app.confirm({ title: `Aceptar a ${x.nombre}`, text: `Pregúntale antes si creó la cuenta: cualquiera puede decir que es ${x.nombre}. Al aceptarla podrá escribirles a quienes sirven en cada servicio.`, ok: 'Aceptar' }))) return;
      esperar(app, e.target, '…', async () => { const ok = await cuenta.responder(x.cuenta, si); app.piden = null; app.toast(ok ? (si ? 'Cuenta aceptada' : 'Solicitud quitada') : 'No se pudo: esa persona ya tiene cuenta, o ya la respondieron'); traer(); });
    };
    caja.replaceChildren(...[
      texto(cuenta.sesion()?.correo),
      !m || m.persona !== store.settings().yo ? texto('Guarda tu número para terminar.') : !m.aprobada ? h('div', { class: 'cn-miturno' }, h('span', {}, 'Falta que alguien del equipo te acepte')) : null,
      field('Tu WhatsApp', input, 'Solo lo usan las cuentas aceptadas, desde un servicio en que te toca.'), guardar,
      piden.length ? [h('b', { class: 'cn-piden' }, 'Piden entrar'), ...piden.map((x) => h('div', { class: 'cn-miturno' }, h('span', {}, x.nombre), h('div', { class: 'cn-row' }, h('button', { class: 'cn-btn sm', onclick: responder(x, false) }, 'Quitar'), h('button', { class: 'cn-btn sm primary', onclick: responder(x, true) }, 'Aceptar'))))] : null,
      h('button', { class: 'cn-btn cn-texto', onclick: () => claveSheet(app) }, 'Cambiar contraseña'),
      h('button', { class: 'cn-btn cn-texto', onclick: () => { cuenta.salir(); app.piden = null; sin(); } }, 'Salir de la cuenta'),
      h('button', { class: 'cn-btn cn-texto', onclick: async (e) => {
        if (!(await app.confirm({ title: 'Eliminar mi cuenta', text: 'Se borran tu correo, tu contraseña y tu número. Tu ficha y tus turnos siguen en el equipo.', ok: 'Eliminar', danger: true }))) return;
        esperar(app, e.target, 'Eliminando…', async () => { await cuenta.borrar(); app.toast('Cuenta eliminada'); sin(); });
      } }, 'Eliminar mi cuenta')].flat().filter(Boolean));
  }
  function sin() {
    caja.replaceChildren(texto('Para escribirle a quienes sirven contigo y que ellos puedan escribirte. Pide un correo y una contraseña.'),
      h('button', { class: 'cn-btn', onclick: () => cuentaSheet(app) }, 'Crear cuenta o entrar'));
  }
  async function traer() {
    if (!cuenta.sesion()) { sin(); return; }
    try { const m = await cuenta.mia(); pintar(m, m?.aprobada ? await cuenta.porAceptar() : []); }
    catch (e) {
      if (!cuenta.sesion()) { sin(); return; }
      caja.replaceChildren(texto(textoDeError(e)), h('button', { class: 'cn-btn', onclick: traer }, 'Reintentar'));
    }
  }
  caja.append(texto('Cargando…')); traer();
  // Al volver a la app se mira si ya lo aceptaron, salvo que esté escribiendo.
  let numeroEscrito = false; caja.addEventListener('input', () => { numeroEscrito = true; });
  const volver = () => { if (document.visibilityState === 'visible' && cuenta.sesion() && !numeroEscrito && caja.isConnected && !app.root.querySelector('.cn-sheet')) traer(); };
  document.addEventListener('visibilitychange', volver); app.onCleanup(() => document.removeEventListener('visibilitychange', volver));
  return h('div', {}, titulo, caja);
}
