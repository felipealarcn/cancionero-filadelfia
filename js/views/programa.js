// El programa de un servicio: el culto de corrido, con quién hace cada cosa.
import { h, icon, iconBtn, sheet, field, compartir } from '../ui.js';
import { porNombre } from './persona.js';
import { corto } from '../roles.js';
import { MOMENTOS, momentos, orden, mover, habitual, nuevoMomento, anterior, copiarDe, quien, mios, noVan, ultimaVez, texto } from '../programa.js';
import { botonAvisar } from './avisos.js';
import { haceCuanto } from '../historial.js';

const fechaCorta = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

export function programaView(app, id) {
  const { store } = app, page = h('div', { class: 'cn-page cn-stack' });
  const l = () => store.setlist(id);
  if (!l()) return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Servicio no encontrado.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver')));
  const persona = (pid) => (store.person(pid) ? corto(store.person(pid), store.people()) : '');
  const titulo = (it) => store.song(it.songId)?.title || 'Sin título';
  function guardar(lista, que = 'cambió el programa del culto') {
    if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién hizo cada cambio'); app.nav('/entrar'); return false; }
    const s = l(); if (!s) { app.toast('Ese servicio ya no está'); return true; }
    s.programa = lista; s.programaAt = Math.max(Date.now(), (s.programaAt || 0) + 1);
    store.anotar(s, 'programa', que); store.saveSetlist(s); app.sync?.schedule(0); draw(); return true;
  }
  function editar(x) {
    if (!l()) { app.toast('Ese servicio ya no está'); return; }
    const nuevo = !x, d = { ...(x || nuevoMomento()) };
    const otroQue = h('input', { value: MOMENTOS.includes(d.que) ? '' : d.que, placeholder: 'Ej. Dedicación de un niño', maxlength: 60, oninput: (e) => { d.que = e.target.value; } });
    const campoQue = field('Nombre del momento', otroQue); campoQue.hidden = MOMENTOS.includes(d.que);
    const otro = h('input', { value: d.nombre || '', placeholder: 'Ej. Pr. invitado', maxlength: 60, oninput: (e) => { d.nombre = e.target.value; } });
    const campoOtro = field('Nombre', otro); campoOtro.hidden = !!d.pid;
    // Junto a cada nombre, cuándo lo hizo por última vez y si no puede ese día: para repartir.
    const gente = h('select', { onchange: (e) => { d.pid = e.target.value; campoOtro.hidden = !!d.pid; } });
    const llenar = () => {
      const fecha = l()?.date || '', hecho = ultimaVez(store.setlists(), d.que, fecha);
      gente.replaceChildren(h('option', { value: '' }, 'Otra persona o nadie'), ...porNombre(store.people()).map((p) => h('option', { value: p.id, selected: d.pid === p.id },
        [p.name, p.disp?.[fecha] === 'no' ? 'no puede ese día' : hecho.has(p.id) ? haceCuanto(hecho.get(p.id), fecha).replace('ayer', 'el día anterior') : ''].filter(Boolean).join(' · '))));
    };
    llenar();
    const s = sheet(app.root, { title: nuevo ? 'Agregar al programa' : d.que, content: h('form', { class: 'cn-stack', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!d.que.trim()) { app.toast('Falta el nombre del momento'); return; }
      const lista = momentos(l() || {});
      if (guardar(nuevo || !lista.some((y) => y.id === d.id) ? [...lista, d] : lista.map((y) => (y.id === d.id ? { ...d, tras: y.tras } : y)))) s.close();
    } },
      field('Qué', h('select', { onchange: (e) => { d.que = e.target.value; campoQue.hidden = !!d.que; llenar(); if (!d.que) otroQue.focus(); } }, MOMENTOS.map((m) => h('option', { value: m, selected: d.que === m }, m)), h('option', { value: '', selected: !MOMENTOS.includes(d.que) }, 'Otra cosa (escribir)'))),
      campoQue,
      field('Quién', gente),
      campoOtro,
      field('Detalle', h('input', { value: d.detalle || '', placeholder: 'Ej. Salmo 100, dura 10 minutos', maxlength: 120, oninput: (e) => { d.detalle = e.target.value; } })),
      h('button', { type: 'submit', class: 'cn-btn primary' }, 'Guardar'),
      nuevo ? null : h('button', { type: 'button', class: 'cn-btn danger', onclick: () => { if (guardar(momentos(l() || {}).filter((y) => y.id !== d.id))) s.close(); } }, 'Quitar del programa')) });
  }
  function fila(x, i, total) {
    if (x.it) return h('div', { class: 'cn-prog cancion' }, h('span', { class: 'cn-num' }, i + 1), h('button', { class: 'cn-progmain', onclick: () => app.nav(`/set/${id}/play/${x.num - 1}`) }, h('b', {}, titulo(x.it)), h('small', {}, ['Canción', persona(x.it.lead) && `canta ${persona(x.it.lead)}`].filter(Boolean).join(' · '))), icon('play', 16));
    const m = x.m, yo = m.pid && m.pid === store.settings().yo;
    const mv = (dir) => { if (l()) guardar(mover(l(), m.id, dir)); };
    return h('div', { class: 'cn-prog' + (yo ? ' yo' : '') }, h('span', { class: 'cn-num' }, i + 1),
      h('button', { class: 'cn-progmain', onclick: () => editar(m) }, h('b', {}, m.que), h('small', {}, [yo ? 'Te toca a ti' : quien(m, persona) || 'Sin asignar', m.detalle].filter(Boolean).join(' · '))),
      iconBtn('up', `Subir ${m.que}`, () => mv(-1), i ? '' : 'cn-off'), iconBtn('down', `Bajar ${m.que}`, () => mv(1), i < total - 1 ? '' : 'cn-off'));
  }
  function draw() {
    const s = l();
    if (!s) { page.replaceChildren(h('div', { class: 'cn-empty' }, 'Este servicio ya no está.', h('button', { class: 'cn-btn', onclick: () => app.nav('/sets') }, 'Volver'))); return; }
    const vacio = !momentos(s).length, previo = anterior(store.setlists(), s), r = orden(s), mias = mios(s, store.settings().yo), faltan = noVan(s, (pid) => store.person(pid)).map(persona).filter(Boolean);
    page.replaceChildren(...[
      h('p', { class: 'cn-muted' }, vacio ? 'Aquí queda el culto de corrido: qué viene antes y después de las canciones, y quién lo hace.' : 'Toca un momento para cambiarlo. Las canciones se ordenan en el servicio.'),
      mias.length ? h('div', { class: 'cn-tuyo' }, ...mias.map((m) => h('div', {}, h('b', {}, `Te toca: ${m.que}`), m.detalle ? h('small', {}, m.detalle) : null))) : null,
      vacio ? h('button', { class: 'cn-btn primary', onclick: () => guardar(habitual(), 'armó el programa del culto') }, 'Partir con el orden habitual') : null,
      vacio && previo ? h('button', { class: 'cn-btn', onclick: () => guardar(copiarDe(previo), 'copió el programa del culto') }, `Copiar el del ${fechaCorta(previo.date)}`) : null,
      faltan.length ? h('p', { class: 'cn-faltan' }, `Ojo: ${faltan.join(', ')} ${faltan.length === 1 ? 'no va' : 'no van'} ese día.`) : null,
      vacio ? null : h('div', { class: 'cn-stack cn-proglista' }, r.map((x, i) => fila(x, i, r.length))),
      h('button', { class: 'cn-btn', onclick: () => editar(null) }, icon('plus', 16), 'Agregar momento'),
      vacio ? null : h('button', { class: 'cn-btn', onclick: () => { if (l()) compartir(app, { text: texto(l(), persona, titulo) }, 'Programa copiado'); } }, icon('share', 18), 'Compartir por mensaje'),
      vacio ? null : botonAvisar(app, s.id, 'programa')].filter(Boolean));
  }
  draw(); app.onCleanup(store.on(draw));
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => history.length > 1 ? history.back() : app.nav(`/set/${id}`)), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Programa del culto'), h('div', { class: 'cn-sub' }, l().name || 'Servicio'))), h('div', { class: 'cn-scroll' }, page));
}
