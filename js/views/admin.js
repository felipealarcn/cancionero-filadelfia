// El panel del administrador: qué espacios hay, cuáles están abiertos, desde y hasta cuándo, y quién puede pedir entrar.
// La base comprueba en cada paso que sea el administrador; esta pantalla sola no puede nada.
import { h, icon, iconBtn, sheet, field, toggle, norm, compartir } from '../ui.js';
import { uid } from '../chordpro.js';
import { textoDeError } from '../cuenta.js';
import { CASA, lista, guardarLista, olvidarDatos } from '../espacio.js';
import { irA } from './acceso.js';
import { direccion } from '../mudanza.js';

const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
const corta = (f) => (f ? f.split('-').reverse().join('/') : '');
function estado(x) {
  if (!x.abierto) return 'Cerrado';
  if (!x.activo) return x.abre && x.abre > new Date().toISOString().slice(0, 10) ? `Se abre el ${corta(x.abre)}` : `Cerró el ${corta(x.cierra)}`;
  if (x.publico) return 'Abierto a cualquiera con la app';
  return x.cierra ? `Abierto hasta el ${corta(x.cierra)}` : 'Abierto para las cuentas aceptadas';
}

/** Copia canciones de Filadelfia a otro espacio: solo las que se marquen. */
async function traerSheet(app, x) {
  const caja = h('div', { class: 'cn-stack' }, h('p', { class: 'cn-muted' }, 'Cargando canciones…'));
  const s = sheet(app.root, { title: `Canciones para ${x.nombre}`, wide: true, content: caja });
  const canciones = async (api) => {
    const m = new Map(); let desde = 0;
    for (;;) { const rows = await api.leer(desde); for (const r of rows) { if (r.tipo === 'song') r.deleted ? m.delete(r.id) : m.set(r.id, r.data); desde = Math.max(desde, r.seq); } if (rows.length < 500) return [...m.values()]; }
  };
  try {
    const destino = app.remotoDe(x.id);
    const [casa, ya] = await Promise.all([canciones(app.remotoDe(CASA)), canciones(destino)]);
    const tiene = new Set(ya.map((c) => norm(c.title || '')));
    const faltan = casa.filter((c) => (c.title || '').trim() && !tiene.has(norm(c.title))).sort((a, b) => a.title.localeCompare(b.title, 'es'));
    if (!faltan.length) { caja.replaceChildren(h('p', { class: 'cn-muted' }, `${x.nombre} ya tiene todas las canciones.`)); return; }
    const elegidas = new Set(), btn = h('button', { class: 'cn-btn primary', disabled: true }, 'Elige canciones');
    const marcar = () => { btn.disabled = !elegidas.size; btn.textContent = elegidas.size ? `Copiar ${elegidas.size}` : 'Elige canciones'; };
    const filas = faltan.map((c) => h('label', { class: 'cn-elige' }, h('input', { type: 'checkbox', onchange: (e) => { e.target.checked ? elegidas.add(c) : elegidas.delete(c); marcar(); } }), h('span', {}, c.title, c.artist ? h('small', { class: 'cn-muted' }, c.artist) : null)));
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = 'Copiando…';
      try {
        const items = [...elegidas].map((c) => { const id = uid(), at = Date.now(), d = { ...structuredClone(c), id, createdAt: at, updatedAt: at }; delete d.log; delete d.antes; return { tipo: 'song', id, updated_at: at, deleted: false, data: d }; });
        for (let i = 0; i < items.length; i += 50) await destino.subir(items.slice(i, i + 50));
        s.close(); app.toast(`${items.length === 1 ? 'Canción copiada' : `${items.length} canciones copiadas`} a ${x.nombre}`); app.recargar();
      } catch { app.toast('No se pudo copiar. Prueba de nuevo'); marcar(); }
    };
    caja.replaceChildren(h('p', { class: 'cn-muted' }, 'Se copian la letra, los acordes y el tono. Lo que cambien allá no cambia en Filadelfia. Las partituras no se copian.'), h('div', { class: 'cn-list' }, filas), btn);
  } catch { caja.replaceChildren(h('p', { class: 'cn-muted' }, 'No se pudieron leer las canciones. Revisa la señal.')); }
}

export function adminView(app) {
  const { cuenta } = app;
  const page = h('div', { class: 'cn-page cn-stack' }, h('p', { class: 'cn-muted' }, 'Cargando…'));
  const vista = h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior ? history.back() : app.nav('/yo'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Administrar la app'))), h('div', { class: 'cn-scroll' }, page));

  async function guardar(x, cambios, aviso) {
    const v = { ...x, ...cambios };
    try {
      if (!(await cuenta.adminGuardar(v))) app.toast('No se pudo. Revisa el nombre y las fechas');
      else if (aviso) app.toast(aviso);
    } catch (e) { app.toast(textoDeError(e)); }
    await traer();
  }
  function fechas(x) {
    const d = { abre: x.abre || '', cierra: x.cierra || '' };
    const campo = (k, t) => field(t, h('input', { type: 'date', value: d[k], oninput: (e) => { d[k] = e.target.value; } }));
    const s = sheet(app.root, { title: `Fechas de ${x.nombre}`, content: h('div', { class: 'cn-stack' }, h('p', { class: 'cn-muted' }, 'Fuera de estas fechas queda cerrado solo. Deja una vacía si no la necesitas.'), campo('abre', 'Se abre el'), campo('cierra', 'Último día abierto'),
      h('button', { class: 'cn-btn primary', onclick: () => { if (d.abre && d.cierra && d.cierra < d.abre) { app.toast('El último día no puede ser antes de abrir'); return; } s.close(); guardar(x, { abre: d.abre || null, cierra: d.cierra || null }, 'Fechas guardadas'); } }, 'Guardar fechas')) });
  }
  function nuevo(hay) {
    let nombre = '';
    const s = sheet(app.root, { title: 'Crear un espacio', content: h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => {
      e.preventDefault(); const n = nombre.trim(), base = slug(n);
      if (base.length < 2) { app.toast('Escribe un nombre'); return; }
      let id = base; for (let i = 2; hay.some((x) => x.id === id); i++) id = `${base}-${i}`;
      s.close(); guardar({ id, nombre: n, abierto: true, recibe: true, publico: false, abre: null, cierra: null }, {}, `${n} creado`);
    } }, field('Nombre', h('input', { maxlength: 40, autocomplete: 'off', placeholder: 'Ej. Retiro de jóvenes', oninput: (e) => { nombre = e.target.value; } }), 'Tendrá sus propias canciones, servicios y equipo.'),
      h('button', { type: 'submit', class: 'cn-btn primary' }, 'Crear')) });
  }
  async function borrar(x) {
    if (!(await app.confirm({ title: `Eliminar ${x.nombre}`, text: `Se borran sus canciones (${x.canciones}), servicios (${x.servicios}), fichas y solicitudes, en todos los teléfonos. Las cuentas que solo estaban ahí se eliminan. Si solo quieres que no entren, usa «Abierto».`, ok: 'Eliminar para siempre', danger: true }))) return;
    try {
      if (await cuenta.adminBorrar(x.id)) { olvidarDatos(x.id); guardarLista(lista().filter((e) => e.espacio !== x.id)); app.toast(`${x.nombre} eliminado`); if (app.espacio === x.id) { irA(app, CASA); return; } }
      else app.toast('No se pudo eliminar');
    } catch (e) { app.toast(textoDeError(e)); }
    traer();
  }
  const interruptor = (t, nota, valor, fn) => h('div', {}, toggle(t, valor, fn), h('small', { class: 'cn-muted' }, nota));
  async function invitar(x, filadelfiaAbierta) {
    // Mientras Filadelfia se vea sin cuenta, quien reciba el enlace también podría mirarla.
    if (x.id !== CASA && filadelfiaAbierta && !(await app.confirm({ title: 'Filadelfia está abierta', text: `Quien reciba la invitación a ${x.nombre} también podría ver y cambiar Filadelfia. Para evitarlo, apaga antes «Ver sin cuenta» arriba.`, ok: 'Invitar igual', cancel: 'Volver' }))) return;
    const url = `${direccion()}#/e/${x.id}/crear`;
    compartir(app, { text: `Te invito a ${x.nombre}. Abre este enlace y crea tu cuenta: ${url}` }, 'Invitación copiada');
  }
  function tarjeta(x, abierta) {
    const casa = x.id === CASA;
    return h('section', { class: 'cn-card cn-stack cn-espacio' },
      h('div', {}, h('h3', {}, x.nombre), h('b', { class: x.activo ? 'cn-abierto' : 'cn-cerrado' }, estado(x)),
        h('small', { class: 'cn-muted' }, `${x.cuentas} ${x.cuentas === 1 ? 'cuenta' : 'cuentas'}${x.piden ? ` · ${x.piden} por aceptar` : ''} · ${x.canciones} canciones · ${x.servicios} servicios`)),
      casa ? interruptor('Ver sin cuenta', 'Encendido: cualquiera con el enlace ve y cambia Filadelfia. Apagado: solo las cuentas aceptadas.', x.publico, async (v) => {
        if (v && !(await app.confirm({ title: 'Abrir Filadelfia a cualquiera', text: 'Quien tenga el enlace podrá ver y cambiar canciones, servicios y fichas, sin cuenta. También quienes entren por otros espacios.', ok: 'Abrir', danger: true }))) { traer(); return; }
        guardar(x, { publico: v }, v ? 'Filadelfia quedó abierta' : 'Filadelfia quedó solo para cuentas aceptadas');
      }) : interruptor('Abierto', 'Apagado: nadie más que tú entra. No se borra nada.', x.abierto, (v) => guardar(x, { abierto: v }, v ? `${x.nombre} abierto` : `${x.nombre} cerrado`)),
      interruptor('Recibe gente nueva', 'Si se puede pedir entrar. Los que ya están no cambian.', x.recibe, (v) => guardar(x, { recibe: v })),
      h('div', { class: 'cn-row wrap' },
        h('button', { class: 'cn-btn sm primary', onclick: () => irA(app, x.id) }, 'Entrar'),
        h('button', { class: 'cn-btn sm', onclick: () => invitar(x, abierta) }, icon('link', 16), 'Invitar'),
        casa ? null : h('button', { class: 'cn-btn sm', onclick: () => fechas(x) }, icon('cal', 16), 'Fechas'),
        casa ? null : h('button', { class: 'cn-btn sm', onclick: () => traerSheet(app, x) }, icon('music', 16), 'Traer canciones'),
        casa ? null : h('button', { class: 'cn-btn sm danger', onclick: () => borrar(x) }, 'Eliminar')));
  }
  async function traer() {
    if (!cuenta?.sesion()) { page.replaceChildren(h('p', { class: 'cn-muted' }, 'Entra con tu cuenta de administrador.')); return; }
    try {
      if (!(await cuenta.soyAdmin())) { page.replaceChildren(h('p', { class: 'cn-muted' }, 'Solo el administrador de la app puede entrar aquí.')); return; }
      const l = await cuenta.adminEspacios();
      app.refrescarEspacios?.(true);
      page.replaceChildren(h('p', { class: 'cn-muted' }, 'Solo tú ves esta pantalla. Las cuentas de cada espacio se aceptan en su pestaña «Yo».'), ...l.map((x) => tarjeta(x, !!l.find((y) => y.id === CASA)?.publico)), h('button', { class: 'cn-btn', onclick: () => nuevo(l) }, icon('plus', 18), 'Crear otro espacio'));
    } catch (e) { page.replaceChildren(h('p', { class: 'cn-muted' }, textoDeError(e)), h('button', { class: 'cn-btn', onclick: traer }, 'Reintentar')); }
  }
  traer();
  return vista;
}
