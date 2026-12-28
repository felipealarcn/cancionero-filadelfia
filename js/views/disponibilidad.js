// «¿Qué domingos puedes?»: cada uno marca los suyos; en «Equipo» se ve quién puede cada día.
import { h, icon, iconBtn, segmented, fmtDate, compartir } from '../ui.js';
import { fechasPorMarcar, porMes, marcar, marcarLibres, puede, sinCubrir, sinResponder } from '../disponibilidad.js';
import { localISO } from '../dates.js';
import { porNombre } from './persona.js';

export function disponibilidadView(app) {
  const { store } = app, page = h('div', { class: 'cn-page cn-stack' });
  let modo = 'yo';
  const fechas = () => fechasPorMarcar(localISO(), store.setlists(), 13); // unos tres meses
  const nombreMes = (k) => { const t = new Date(`${k}-15T12:00:00`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
  const guardar = (disp) => { const p = store.yo(); if (!p) return; p.disp = disp; store.savePerson(p); app.sync?.schedule(0); draw(); };
  const titulo = (f) => { const l = store.setlists().find((x) => x.date === f); return h('div', {}, h('b', {}, fmtDate(f)), l ? h('small', {}, l.name || 'Servicio') : null); };
  const nombres = (l) => l.map((p) => p.name.split(' ')[0]).join(', ');
  function mias() {
    const yo = store.yo();
    if (!yo) return [h('p', { class: 'cn-muted' }, 'Primero dinos quién eres.'), h('button', { class: 'cn-btn primary', onclick: () => app.nav('/entrar') }, 'Entrar')];
    const boton = (f, v, t) => h('button', { class: 'cn-pill' + (puede(yo, f) === v ? ' on' : ''), 'aria-pressed': String(puede(yo, f) === v), onclick: () => guardar(marcar(store.yo()?.disp, f, v, localISO())) }, t);
    return [h('p', { class: 'cn-muted' }, 'Marca los días que vienen. El líder arma los equipos con esto.'),
      ...porMes(fechas()).flatMap(([mes, dias]) => [
        h('div', { class: 'cn-row between' }, h('h3', { class: 'cn-h3' }, nombreMes(mes)),
          dias.some((f) => !puede(yo, f)) ? h('button', { class: 'cn-btn sm', onclick: () => guardar(marcarLibres(store.yo()?.disp, dias, localISO())) }, 'Puedo todo el mes') : null),
        h('div', { class: 'cn-list' }, dias.map((f) => h('div', { class: 'cn-disp' }, titulo(f), h('div', { class: 'cn-row' }, boton(f, 'si', 'Puedo'), boton(f, 'no', 'No puedo')))))])];
  }
  function equipo() {
    const gente = porNombre(store.people());
    const [mes, dias] = porMes(fechas())[0] || ['', []], faltan = sinResponder(gente, dias);
    const pedir = () => compartir(app, { text: `¿Qué domingos de ${nombreMes(mes).split(' ')[0].toLowerCase()} puedes? Márcalos en la aplicación, en «Yo».\nFaltan: ${nombres(faltan)}\n${location.origin}${location.pathname}` }, 'Mensaje copiado');
    return [faltan.length && dias.length ? h('button', { class: 'cn-btn', onclick: pedir }, icon('share', 18), `Pedir que respondan (${faltan.length})`) : null, ...porMes(fechas()).flatMap(([mes, dias]) => [h('h3', { class: 'cn-h3' }, nombreMes(mes)), h('div', { class: 'cn-list' }, dias.map((f) => {
      const si = gente.filter((p) => puede(p, f) === 'si'), no = gente.filter((p) => puede(p, f) === 'no'), sin = gente.length - si.length - no.length;
      const falta = sinCubrir(store.setlists(), si, f);
      return h('div', { class: 'cn-disp col' }, titulo(f),
        h('small', {}, si.length ? `Pueden (${si.length}): ${nombres(si)}` : 'Nadie ha dicho que puede'),
        no.length ? h('small', { class: 'cn-faltan' }, `No pueden: ${nombres(no)}`) : null,
        falta.length ? h('small', { class: 'cn-faltan' }, `Con esos falta: ${falta.join(', ')}`) : null,
        sin ? h('small', { class: 'cn-muted' }, `${sin} sin responder`) : null);
    }))])].filter(Boolean);
  }
  function draw() {
    page.replaceChildren(segmented([['yo', 'Mis días'], ['equipo', 'Equipo']], modo, (v) => { modo = v; draw(); }), ...(modo === 'yo' ? mias() : equipo()));
  }
  draw(); app.onCleanup(store.on(draw));
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => history.length > 1 ? history.back() : app.nav('/yo')), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, '¿Qué domingos puedes?'))), h('div', { class: 'cn-scroll' }, page));
}
