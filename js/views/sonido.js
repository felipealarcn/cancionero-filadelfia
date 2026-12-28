// «Púlpito y sonido» de un servicio: el dibujo de dónde va cada uno y la lista por canal de la mesa.
import { h, icon, iconBtn, sheet, field, compartir } from '../ui.js';
import { uid } from '../chordpro.js';
import { LUGARES, CONEXIONES, nombreLugar, desdeEquipo, anterior, copiarDe, porCanal, repetidos, noVan, texto } from '../sonido.js';
import { convocado } from '../historial.js';
import { porNombre } from './persona.js';
import { corto } from '../roles.js';
import { botonAvisar } from './avisos.js';

const fechaCorta = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

export function sonidoView(app, id) {
  const { store } = app, page = h('div', { class: 'cn-page cn-stack' });
  const l = () => store.setlist(id);
  if (!l()) return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Servicio no encontrado.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver')));
  const quien = (x) => (store.person(x.pid) ? corto(store.person(x.pid), store.people()) : x.nombre || '');
  function guardar(lista, que = 'cambió la distribución del sonido') {
    if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién hizo cada cambio'); app.nav('/entrar'); return false; }
    const s = l(); if (!s) { app.toast('Ese servicio ya no está'); return true; }
    s.sonido = lista; s.sonidoAt = Math.max(Date.now(), (s.sonidoAt || 0) + 1);
    store.anotar(s, 'sonido', que); store.saveSetlist(s); app.sync?.schedule(0); draw(); return true;
  }
  function editar(x) {
    if (!l()) { app.toast('Ese servicio ya no está'); return; }
    const nuevo = !x, d = { ...(x || { id: uid(), pid: '', nombre: '', que: CONEXIONES[0], detalle: '', canal: String(porCanal(l().sonido || []).filter((y) => /^\d+$/.test(y.canal)).reduce((m, y) => Math.max(m, +y.canal), 0) + 1), lugar: 'dc' }) };
    const otro = h('input', { value: d.nombre || '', placeholder: 'Ej. Pista, predicador, batería', oninput: (e) => { d.nombre = e.target.value; } });
    const campoOtro = field('Nombre', otro); campoOtro.hidden = !!d.pid;
    const s = sheet(app.root, { title: nuevo ? 'Agregar conexión' : `Canal ${d.canal || '?'}`, content: h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!d.pid && !d.nombre.trim()) { app.toast('Falta quién o qué va en este canal'); return; }
      const lista = l()?.sonido || [];
      if (guardar(nuevo ? [...lista, d] : lista.map((y) => (y.id === d.id ? d : y)))) s.close();
    } },
      field('Quién', h('select', { onchange: (e) => { d.pid = e.target.value; campoOtro.hidden = !!d.pid; } }, h('option', { value: '' }, 'Otra cosa (escribir)'), porNombre(store.people()).map((p) => h('option', { value: p.id, selected: d.pid === p.id }, p.name)))),
      campoOtro,
      field('Canal de la mesa', h('input', { value: d.canal, inputmode: 'numeric', maxlength: 6, oninput: (e) => { d.canal = e.target.value.trim(); } })),
      field('Qué conecta', h('select', { onchange: (e) => { d.que = e.target.value; } }, CONEXIONES.map((c) => h('option', { value: c, selected: d.que === c }, c)))),
      field('Detalle', h('input', { value: d.detalle || '', placeholder: 'Ej. Guitarra, soprano, micrófono azul', maxlength: 60, oninput: (e) => { d.detalle = e.target.value; } })),
      field('Dónde se pone', h('select', { onchange: (e) => { d.lugar = e.target.value; } }, LUGARES.map(([v, t]) => h('option', { value: v, selected: d.lugar === v }, t)))),
      h('button', { type: 'submit', class: 'cn-btn primary' }, 'Guardar'),
      nuevo ? null : h('button', { type: 'button', class: 'cn-btn danger', onclick: () => { if (guardar((l()?.sonido || []).filter((y) => y.id !== d.id))) s.close(); } }, 'Quitar')) });
  }
  function draw() {
    const s = l();
    if (!s) { page.replaceChildren(h('div', { class: 'cn-empty' }, 'Este servicio ya no está.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver'))); return; }
    const lista = s.sonido || [], previo = anterior(store.setlists(), s), rep = repetidos(lista), yo = store.settings().yo;
    const mios = porCanal(lista).filter((x) => x.pid && x.pid === yo);
    const vacio = !lista.length, faltan = noVan(s, (p) => store.person(p)).map((pid) => store.person(pid) && corto(store.person(pid), store.people())).filter(Boolean);
    page.replaceChildren(...[
      h('p', { class: 'cn-muted' }, vacio ? 'Todavía no está armado. Aquí queda dónde va cada uno y en qué canal de la mesa se conecta.' : 'Visto desde las bancas. Toca a alguien para cambiarlo.'),
      mios.length ? h('div', { class: 'cn-tuyo' }, ...mios.map((x) => h('div', {}, h('b', {}, `Tu canal: ${x.canal || '?'}`), h('small', {}, [x.que, x.detalle, nombreLugar(x.lugar).toLowerCase()].filter(Boolean).join(' · '))))) : null,
      vacio ? null : h('div', { class: 'cn-pulpito' }, LUGARES.map(([v, t]) => h('div', { class: 'cn-lugar' }, h('small', {}, t), porCanal(lista).filter((x) => x.lugar === v).map((x) => h('button', { class: 'cn-puesto' + (x.pid && x.pid === yo ? ' yo' : ''), onclick: () => editar(x) }, h('b', {}, x.canal || '?'), h('span', {}, quien(x) || x.detalle)))))),
      vacio ? null : h('small', { class: 'cn-bancas' }, 'Bancas'),
      rep.length ? h('p', { class: 'cn-faltan' }, `Ojo: el canal ${rep.join(' y el ')} está repetido.`) : null,
      faltan.length ? h('p', { class: 'cn-faltan' }, `Ojo: ${faltan.join(', ')} ${faltan.length === 1 ? 'no va' : 'no van'} ese día.`) : null,
      vacio ? null : h('div', { class: 'cn-list' }, porCanal(lista).map((x) => h('button', { class: 'cn-rowbtn', onclick: () => editar(x) }, h('b', { class: 'cn-canal' }, x.canal || '?'), h('div', {}, h('b', {}, quien(x) || x.detalle || 'Sin nombre'), h('small', { class: 'cn-wraptext' }, [x.detalle, x.que, nombreLugar(x.lugar).toLowerCase()].filter(Boolean).join(' · '))), icon('chevR', 18)))),
      vacio && (s.team || []).length ? h('button', { class: 'cn-btn primary', onclick: () => guardar(desdeEquipo(s, (p) => store.person(p), convocado), 'armó la distribución del sonido') }, 'Armar con el equipo de este servicio') : null,
      vacio && previo ? h('button', { class: 'cn-btn', onclick: () => guardar(copiarDe(previo), 'copió la distribución del sonido') }, `Copiar la del ${fechaCorta(previo.date)}`) : null,
      h('button', { class: 'cn-btn' + (vacio && !(s.team || []).length && !previo ? ' primary' : ''), onclick: () => editar(null) }, icon('plus', 16), 'Agregar canal'),
      vacio ? null : h('button', { class: 'cn-btn', onclick: () => compartir(app, { text: texto(l(), quien) }, 'Distribución copiada') }, icon('share', 18), 'Compartir por mensaje'),
      vacio ? null : botonAvisar(app, s.id, 'sonido')].filter(Boolean));
  }
  draw(); app.onCleanup(store.on(draw));
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => history.length > 1 ? history.back() : app.nav(`/set/${id}`)), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Púlpito y sonido'), h('div', { class: 'cn-sub' }, l().name || 'Servicio'))), h('div', { class: 'cn-scroll' }, page));
}
