// Bienvenida, crear la cuenta paso a paso, entrar y editar el perfil propio.
import { casillaPrivacidad } from './privacidad.js';
import { h, icon, iconBtn, field, toggle, norm } from '../ui.js';
import { enLista, parteDeRoles } from '../roles.js';
import { telWhatsApp } from '../telefono.js';
import { textoDeError } from '../cuenta.js';
import { fotoValida, hacerFoto } from '../foto.js';
import { avatar, serYo, elegirRoles } from './persona.js';
import { CASA, nombreDe, guardarLista, abiertosGuardados, guardarAbiertos, marcarAcceso } from '../espacio.js';
import { irA } from './acceso.js';

const logo = () => h('img', { class: 'cn-logo', src: new URL('../../icons/icon-v4-192.png', import.meta.url).href, alt: '' });
const porNombre = (l) => [...l].sort((a, b) => a.name.localeCompare(b.name, 'es'));
const marco = (volver, page, titulo = '') => h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, volver ? iconBtn('back', 'Volver', volver) : h('span'), h('div', { class: 'cn-titlewrap' }, titulo ? h('div', { class: 'cn-title' }, titulo) : null)), h('div', { class: 'cn-scroll' }, page));
const atras = (app) => () => (app.anterior ? history.back() : app.nav('/'));

/** El círculo grande con la foto: tocarlo abre las fotos del teléfono. */
function fotoPicker(app, d, alCambiar = () => {}) {
  const caja = h('div', { class: 'cn-fotopick' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try { d.foto = await hacerFoto(f); pintar(); alCambiar(); } catch { app.toast('No pude usar esa imagen. Prueba con otra'); }
  } });
  function pintar() {
    const hay = fotoValida(d.foto);
    caja.replaceChildren(
      h('button', { type: 'button', class: 'cn-fotobtn', 'aria-label': hay ? 'Cambiar foto' : 'Poner foto', onclick: () => file.click() }, avatar({ name: d.name, foto: d.foto }, 'enorme'), h('span', { class: 'cn-camara' }, icon(hay ? 'edit' : 'plus', 16))),
      h('div', {}, h('b', {}, 'Foto de perfil'), h('small', { class: 'cn-muted' }, 'La ve tu equipo.'),
        hay ? h('button', { type: 'button', class: 'cn-btn cn-texto', onclick: () => { d.foto = ''; pintar(); alCambiar(); } }, 'Quitar foto') : h('button', { type: 'button', class: 'cn-btn sm', onclick: () => file.click() }, 'Elegir foto')), file);
  }
  pintar(); return caja;
}

/** La primera pantalla: se elige a qué grupo se entra y después se crea la cuenta o se entra. */
export function bienvenidaView(app) {
  const { store, cuenta } = app, casa = { id: CASA, nombre: 'Filadelfia', publico: false };
  let abiertos = abiertosGuardados(), elegido = app.espacio || CASA;
  const page = h('div', { class: 'cn-page cn-hola' });
  const punto = (ic, t, s) => h('li', {}, icon(ic, 22), h('div', {}, h('b', {}, t), h('small', {}, s)));
  const grupos = () => {
    const l = abiertos.length ? [...abiertos] : [casa];
    if (!l.some((x) => x.id === app.espacio) && app.espacio) l.push({ id: app.espacio, nombre: nombreDe(app.espacio), publico: false });
    return l;
  };
  const publico = () => !!grupos().find((x) => x.id === elegido)?.publico;
  /** Si se eligió otro grupo, la app se abre de nuevo ya dentro de él. */
  function ir(ruta) {
    if (elegido === app.espacio || !app.espacio) { app.nav(ruta); return; }
    marcarAcceso(elegido, publico());
    irA(app, elegido, ruta);
  }
  /** Cada grupo se presenta a su manera: el de la iglesia como siempre, los otros como actividad aparte. */
  function presentacion() {
    const x = grupos().find((g) => g.id === elegido);
    if (elegido === CASA) return { titulo: 'Ministerio de Alabanza', sub: 'Iglesia Bautista Filadelfia · La Florida', puntos: [['cal', 'Tus cultos', 'Cuándo sirves, qué cantas y quién va.'], ['music', 'Lo mismo para todos', 'Tonos, letras y partituras iguales en cada teléfono.'], ['users', 'Tu equipo', 'Cada uno con su nombre y su foto.']] };
    return { titulo: x?.nombre || nombreDe(elegido), sub: 'Equipo de alabanza · Jóvenes de distintas iglesias', puntos: [['cal', 'Cada momento', 'Cuándo te toca, qué se canta y quién va.'], ['music', 'Todos en el mismo tono', 'Las canciones de esta actividad, iguales en cada teléfono.'], ['users', 'El equipo', 'Quiénes sirven, con su nombre y su foto.']] };
  }
  function pintar() {
    const { titulo, sub, puntos } = presentacion();
    const otros = grupos().filter((g) => g.id !== elegido);
    page.classList.toggle('otro', elegido !== CASA);
    page.replaceChildren(
      logo(), h('h1', {}, titulo), h('p', { class: 'cn-muted' }, sub), h('ul', {}, puntos.map((p) => punto(...p))),
      h('div', { class: 'cn-stack' },
        h('button', { class: 'cn-btn primary', onclick: () => ir('/crear') }, 'Crear mi cuenta'),
        ...[cuenta ? h('button', { class: 'cn-btn', onclick: () => ir('/ingresar') }, 'Ya tengo cuenta') : null,
          ...otros.map((g) => h('button', { class: 'cn-btn cn-texto cn-otrogrupo', onclick: () => { elegido = g.id; pintar(); page.parentElement?.scrollTo(0, 0); } },
            g.id === CASA ? 'Volver al ministerio de Filadelfia' : `Ir al ${g.nombre}`, icon('chevR', 16)))].filter(Boolean)));
  }
  pintar();
  cuenta?.abiertos?.().then((l) => { abiertos = l; guardarAbiertos(l); if (page.isConnected) pintar(); }, () => {});
  return h('div', { class: 'cn-view' }, h('div', { class: 'cn-scroll' }, page));
}

export function crearView(app) {
  const { store, cuenta } = app;
  const yo = store.yo(), conCuenta = !!cuenta && !cuenta.sesion();
  const d = { id: yo?.id || '', name: yo?.name || '', roles: [...(yo?.roles || [])], foto: yo?.foto || '', correo: '', clave: '', numero: '' };
  const PASOS = ['perfil', 'roles', ...(conCuenta ? ['acceso'] : [])];
  let paso = 0, ver = false;
  const page = h('div', { class: 'cn-page cn-alta' });
  const arriba = () => app.root.querySelector('.cn-scroll')?.scrollTo(0, 0);
  const ir = (n) => { paso = n; pintar(); arriba(); };
  const campo = (k, label, attrs, hint) => field(label, h('input', { value: d[k], ...attrs, oninput: (e) => { d[k] = e.target.value; } }), hint);
  const cabeza = (t, s) => [h('div', { class: 'cn-avance', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': PASOS.length, 'aria-valuenow': paso + 1 }, PASOS.map((_, i) => h('i', { class: i <= paso ? 'on' : '' }))),
    h('small', { class: 'cn-muted' }, `Paso ${paso + 1} de ${PASOS.length}`), h('h2', {}, t), h('p', { class: 'cn-muted' }, s)];
  const usar = (p) => { Object.assign(d, { id: p.id, name: p.name, roles: [...(p.roles || [])], foto: p.foto || '' }); pintar(); };

  async function deQuien() {
    d.name = d.name.trim();
    if (!d.name) { app.toast('Escribe tu nombre'); return; }
    const ya = store.people().find((x) => x.id !== d.id && norm(x.name).replace(/\s+/g, ' ').trim() === norm(d.name).replace(/\s+/g, ' ').trim());
    if (ya) {
      const soy = await app.confirm({ title: `Ya hay una ficha de ${ya.name}`, text: 'Si eres tú, sigue con esa: ahí están tus turnos y lo que ya serviste.', ok: 'Soy yo', cancel: 'Es otra persona' });
      if (soy === null) return;
      if (soy) usar(ya);
    }
    ir(1);
  }
  /** La ficha queda guardada y este teléfono pasa a ser de esa persona. */
  function guardarPerfil() {
    const antes = d.id ? store.person(d.id) : null;
    const p = store.savePerson({ ...(antes || {}), ...(d.id ? { id: d.id } : {}), name: d.name, roles: d.roles, ...(d.foto || antes?.foto ? { foto: d.foto } : {}) });
    d.id = p.id; serYo(app, p); if (parteDeRoles(p.roles)) store.setSetting('miParte', parteDeRoles(p.roles));
    store.setSetting('bienvenida', true); app.sync?.schedule(0);
    return p;
  }
  function final(conAcceso, aprobada) {
    page.replaceChildren(h('div', { class: 'cn-listo' }, avatar(store.yo(), 'enorme'), h('h2', {}, `Listo, ${d.name.split(' ')[0]}`), h('p', { class: 'cn-muted' }, enLista(d.roles)),
      conAcceso ? h('p', { class: 'cn-estadocuenta' }, aprobada ? 'Tu cuenta está activa.' : `Tu cuenta quedó creada. Cuando ${app.espacio === 'filadelfia' ? 'el administrador' : 'un líder'} la acepte vas a ver ${nombreDe(app.espacio)}.`) : null,
      h('button', { class: 'cn-btn primary', onclick: () => app.reemplazar('/') }, 'Ir al inicio'))); arriba(); // ya es alguien: el inicio le muestra sus turnos
  }
  async function terminar(btn) {
    const n = telWhatsApp(d.numero);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo.trim())) { app.toast('Revisa el correo'); return; }
    if (d.clave.length < 8) { app.toast('La contraseña necesita al menos 8 letras o números'); return; }
    if (!/^[0-9]{10,15}$/.test(n)) { app.toast(d.numero?.trim() ? 'Revisa el número: faltan o sobran dígitos' : 'Falta tu WhatsApp: es obligatorio'); return; }
    if (!d.acepta) { app.toast('Marca que aceptas el aviso de privacidad'); return; }
    if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Creando tu cuenta…';
    try {
      const p = guardarPerfil();
      await cuenta.crear(d.correo, d.clave);
      let m = null;
      try {
        await app.sync?.now();
        // Si el grupo es solo con cuenta, la ficha todavía no está allá: se pide entrar y la crea la base.
        m = app.bloqueado() ? await app.pedirEntrar(p, n) : await cuenta.guardar(p.id, n).catch((e) => app.pedirEntrar(p, n).catch(() => { throw e; }));
      }
      catch (e) { app.toast(e.codigo === 'cerrado' ? textoDeError(e) : 'La cuenta quedó creada. Falta guardar tu número en «Yo»'); }
      d.clave = ''; app.piden = null; final(true, !!m?.aprobada);
    } catch (e) { app.toast(textoDeError(e)); btn.disabled = false; btn.textContent = 'Crear mi cuenta'; }
  }
  function pintar() {
    const p = PASOS[paso];
    if (p === 'perfil') {
      const equipo = !yo && !d.id ? porNombre(store.people()) : [];
      page.replaceChildren(...[...cabeza('Tu perfil', 'Así te verá el equipo.'), fotoPicker(app, d), campo('name', 'Nombre y apellido', { autocomplete: 'name', maxlength: 80, placeholder: 'Ej. Ana Rojas' }),
        equipo.length ? h('details', { class: 'cn-yaestoy' }, h('summary', {}, 'Ya me anotaron en el equipo'), h('div', { class: 'cn-list' }, equipo.map((x) => h('button', { type: 'button', class: 'cn-rowbtn', onclick: () => usar(x) }, avatar(x), h('div', {}, h('b', {}, x.name), h('small', {}, enLista(x.roles))))))) : null,
        h('button', { class: 'cn-btn primary', onclick: deQuien }, 'Continuar')].filter(Boolean));
    } else if (p === 'roles') {
      page.replaceChildren(...cabeza('¿En qué sirves?', 'Marca todo lo que haces. El primero es el principal y decide qué videos y partituras ves primero.'), elegirRoles(d.roles, (r) => { d.roles = r; }),
        h('button', { class: 'cn-btn primary', onclick: () => { if (!d.roles.length) { app.toast('Marca al menos uno'); return; } if (conCuenta) ir(2); else { guardarPerfil(); final(false); } } }, conCuenta ? 'Continuar' : 'Guardar mi perfil'));
    } else {
      const btn = h('button', { type: 'submit', class: 'cn-btn primary' }, 'Crear mi cuenta');
      page.replaceChildren(h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => { e.preventDefault(); terminar(btn); } }, ...cabeza('Tu acceso', 'Con esto entras desde cualquier teléfono y el equipo puede escribirte.'),
        campo('correo', 'Correo', { type: 'email', inputmode: 'email', autocomplete: 'username', autocapitalize: 'none', maxlength: 200 }, 'Solo lo ves tú.'),
        campo('clave', 'Contraseña', { type: ver ? 'text' : 'password', 'data-clave': '', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', autocomplete: 'new-password', maxlength: 72 }, 'Al menos 8. La app no puede mandarte otra por correo.'),
        toggle('Ver la contraseña', ver, (v) => { ver = v; page.querySelector('[data-clave]').type = v ? 'text' : 'password'; }),
        campo('numero', 'Tu WhatsApp', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '9 1234 5678' }, 'Obligatorio, para coordinar ensayos y cultos. Solo lo usan las cuentas aceptadas del equipo.'),
        casillaPrivacidad(app, d), btn, h('button', { type: 'button', class: 'cn-btn cn-texto', onclick: () => { guardarPerfil(); app.reemplazar('/ingresar'); } }, 'Ya tengo cuenta: entrar')));
    }
  }
  pintar();
  // Quien llega por la invitación abre esto antes de que baje el equipo: al llegar se muestra la lista, sin interrumpir a quien escribe.
  app.onCleanup(store.onRemote(() => { if (paso === 0 && !page.querySelector('.cn-yaestoy') && !page.contains(document.activeElement)) pintar(); }));
  return marco(() => (paso ? ir(paso - 1) : atras(app)()), page);
}

export function ingresarView(app) {
  const { store, cuenta } = app;
  if (!cuenta) return marco(atras(app), h('div', { class: 'cn-empty' }, 'Esta copia no tiene cuentas.'));
  const d = { correo: '', clave: '' }; let ver = false;
  const campo = (k, label, attrs) => field(label, h('input', { ...attrs, oninput: (e) => { d[k] = e.target.value; } }));
  const clave = campo('clave', 'Contraseña', { type: 'password', autocomplete: 'current-password', autocapitalize: 'none', maxlength: 72 });
  const btn = h('button', { type: 'submit', class: 'cn-btn primary' }, 'Entrar');
  async function entrar() {
    if (!d.correo.trim() || !d.clave) { app.toast('Escribe tu correo y tu contraseña'); return; }
    if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Entrando…';
    try {
      await cuenta.entrar(d.correo, d.clave);
      const suyos = (await cuenta.espacios?.().catch(() => [])) || [];
      guardarLista(suyos);
      // Quien no es de Filadelfia va directo a su espacio.
      if (suyos.length && app.espacio === CASA && !suyos.some((x) => x.espacio === CASA)) { irA(app, suyos[0].espacio); return; }
      const m = await cuenta.mia();
      await app.sync?.now();
      if (app.bloqueado()) { if (m) store.setSetting('yo', m.persona); app.reemplazar('/'); return; }
      const p = m && store.person(m.persona);
      store.setSetting('bienvenida', true); app.piden = null;
      if (p) { serYo(app, p); app.toast(`Hola, ${p.name.split(' ')[0]}`); app.reemplazar('/'); }
      else if (store.yo()) app.reemplazar('/yo');
      else { app.toast('Entraste. Ahora dinos quién eres'); app.reemplazar('/entrar'); }
    } catch (e) { app.toast(textoDeError(e)); btn.disabled = false; btn.textContent = 'Entrar'; }
  }
  return marco(atras(app), h('div', { class: 'cn-page cn-alta cn-hola' }, logo(), h('h2', {}, 'Entrar'), h('p', { class: 'cn-muted' }, 'Con el correo y la contraseña de tu cuenta.'),
    h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => { e.preventDefault(); entrar(); } },
      campo('correo', 'Correo', { type: 'email', inputmode: 'email', autocomplete: 'username', autocapitalize: 'none', maxlength: 200 }), clave,
      toggle('Ver la contraseña', ver, (v) => { ver = v; clave.querySelector('input').type = v ? 'text' : 'password'; }), btn,
      h('p', { class: 'cn-muted cn-olvido' }, '¿Olvidaste la contraseña? Pídele al administrador una provisoria y después cámbiala en «Yo».'))));
}

export function perfilView(app) {
  const { store } = app, yo = store.yo();
  if (!yo) return crearView(app);
  const d = { name: yo.name, roles: [...(yo.roles || [])], foto: yo.foto || '' };
  // La foto queda al elegirla: antes se perdía al volver sin tocar «Guardar».
  const guardarFoto = () => {
    const a = store.yo(); if (!a) return; const antes = a.foto || '', nueva = d.foto;
    store.savePerson({ ...a, foto: nueva }); app.sync?.schedule(0);
    app.toast(nueva ? 'Foto guardada. La ve todo el equipo' : 'Foto quitada', { texto: 'Deshacer', fn: () => { const v = store.yo(); if (!v) return; store.savePerson({ ...v, foto: antes }); app.sync?.schedule(0); if (app.ruta === '/perfil') app.recargar(); } });
  };
  const cambio = () => d.name.trim() !== yo.name || d.roles.join('|') !== (yo.roles || []).join('|');
  const volver = async () => {
    if (cambio()) { const si = await app.confirm({ title: '¿Guardar los cambios?', text: 'Cambiaste tu perfil y todavía no lo guardas.', ok: 'Guardar', cancel: 'Descartar' }); if (si === null) return; if (si) { guardar(); return; } }
    atras(app)();
  };
  function guardar() {
    d.name = d.name.trim(); if (!d.name) { app.toast('Falta tu nombre'); return; }
    const actual = store.yo(); if (!actual) { app.nav('/yo'); return; }
    store.savePerson({ ...actual, name: d.name, roles: d.roles });
    app.sync?.schedule(0); app.toast(navigator.onLine === false ? 'Guardado. Se verá cuando vuelva la señal' : 'Guardado. Lo ve todo el equipo'); atras(app)();
  }
  return marco(volver, h('div', { class: 'cn-page cn-alta cn-stack' }, fotoPicker(app, d, guardarFoto),
    field('Nombre y apellido', h('input', { value: d.name, autocomplete: 'name', maxlength: 80, oninput: (e) => { d.name = e.target.value; } })),
    h('div', {}, h('b', {}, 'En qué sirvo'), elegirRoles(d.roles, (r) => { d.roles = r; })),
    h('button', { class: 'cn-btn primary', onclick: guardar }, 'Guardar cambios')), 'Editar perfil');
}
