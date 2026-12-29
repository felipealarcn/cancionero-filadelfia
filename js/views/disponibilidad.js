// «¿Qué domingos puedes?»: cada uno marca los suyos; en «Equipo» se ve quién puede cada día.
import { h, icon, iconBtn, segmented, fmtDate, compartir } from '../ui.js';
import { CASA } from '../espacio.js';
import { fechasDelSemestre, porMes, marcar, marcarLibres, puede, sinCubrir, calzarTurnos } from '../disponibilidad.js';
import { localISO } from '../dates.js';
import { porNombre } from './persona.js';

export function disponibilidadView(app) {
  // Solo el ministerio de la iglesia se arma domingo a domingo.
  if (app.espacio !== CASA) { queueMicrotask(() => app.reemplazar('/')); return h('div', { class: 'cn-view' }); }
  const { store } = app, page = h('div', { class: 'cn-page cn-stack' });
  let modo = 'yo';
  const fechas = () => fechasDelSemestre(localISO(), store.setlists());
  const nombreMes = (k) => { const t = new Date(`${k}-15T12:00:00`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
  const ultimoMes = (l) => nombreMes(l[l.length - 1].slice(0, 7)).split(' ')[0].toLowerCase();
  const guardar = (disp) => { const p = store.yo(); if (!p) return; p.disp = disp; store.savePerson(p); app.sync?.schedule(0); draw(); };
  /** Marca un día y, si ese día ya había un turno, lo cambia también. */
  const marcarDia = (f, v) => {
    const yo = store.yo(); if (!yo) return;
    const antes = puede(yo, f), disp = marcar(yo.disp, f, v, localISO()), ahora = disp[f] || '';
    guardar(disp);
    const { hechos, deshacer } = calzarTurnos(store, yo.id, f, antes, ahora); if (!hechos.length) return;
    app.sync?.schedule(0);
    const rol = hechos.find((x) => x.role)?.role, dia = fmtDate(f).split(',').pop().trim();
    app.toast(ahora === 'no' ? `Avisado: el ${dia} ya no vas${rol ? ` en ${rol}` : ''}` : rol ? `Vuelves a estar en el equipo del ${dia}. Falta que confirmes` : `Quitado tu aviso del ${dia}`, { texto: 'Deshacer', fn: () => {
      const p = store.yo(); if (!p) return;
      const d = { ...p.disp }; if (antes) d[f] = antes; else delete d[f];
      deshacer(); guardar(d);
    } });
  };
  const titulo = (f) => { const l = store.setlists().find((x) => x.date === f); const t = modo === 'yo' && l && store.yo() && store.turno(l, store.yo().id);
    return h('div', {}, h('b', {}, fmtDate(f)), l ? h('small', {}, [l.name || 'Servicio', t && t.status !== 'no' && t.role ? `te toca ${t.role}` : ''].filter(Boolean).join(' · ')) : null); };
  const nombres = (l) => l.map((p) => p.name.split(' ')[0]).join(', ');
  function mias() {
    const yo = store.yo();
    if (!yo) return [h('p', { class: 'cn-muted' }, 'Primero dinos quién eres.'), h('button', { class: 'cn-btn primary', onclick: () => app.nav('/entrar') }, 'Entrar')];
    const boton = (f, v, t) => h('button', { class: 'cn-pill' + (puede(yo, f) === v ? ' on' : ''), 'aria-pressed': String(puede(yo, f) === v), onclick: () => marcarDia(f, v) }, t);
    const todas = fechas(), faltan = todas.filter((f) => !puede(yo, f)).length;
    return [h('p', { class: 'cn-muted' }, `Marca los domingos hasta ${ultimoMes(todas)}. El líder arma los equipos con esto.`),
      h('p', {}, h('b', {}, faltan ? `Llevas ${todas.length - faltan} de ${todas.length}` : 'Semestre completo'), faltan ? '' : '. Puedes cambiarlo cuando quieras.'),
      ...porMes(todas).flatMap(([mes, dias]) => [
        h('div', { class: 'cn-row between' }, h('h3', { class: 'cn-h3' }, nombreMes(mes)),
          dias.some((f) => !puede(yo, f)) ? h('button', { class: 'cn-btn sm', onclick: () => guardar(marcarLibres(store.yo()?.disp, dias, localISO())) }, 'Puedo todo el mes') : null),
        h('div', { class: 'cn-list' }, dias.map((f) => h('div', { class: 'cn-disp' }, titulo(f), h('div', { class: 'cn-row' }, boton(f, 'si', 'Puedo'), boton(f, 'no', 'No puedo')))))])];
  }
  function equipo() {
    const gente = porNombre(store.people());
    const dias = fechas(), faltan = gente.filter((p) => dias.some((f) => !puede(p, f)));
    const pedir = () => compartir(app, { text: `¿Qué domingos puedes hasta ${ultimoMes(dias)}? Márcalos en la aplicación, en «Yo».\nFaltan: ${nombres(faltan)}\n${location.origin}${location.pathname}` }, 'Mensaje copiado');
    return [faltan.length && dias.length ? h('button', { class: 'cn-btn', onclick: pedir }, icon('share', 18), `Pedir que completen (${faltan.length})`) : null, ...porMes(fechas()).flatMap(([mes, dias]) => [h('h3', { class: 'cn-h3' }, nombreMes(mes)), h('div', { class: 'cn-list' }, dias.map((f) => {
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

/** Los próximos domingos con lo que marqué, a la vista: en la portada y en Servicios. */
export function tiraDomingos(app) {
  if (app.espacio !== CASA) return null;
  const yo = app.store.yo(); if (!yo) return null;
  const todas = fechasDelSemestre(localISO(), app.store.setlists()), falta = todas.filter((f) => !puede(yo, f)), faltan = falta.length;
  const dias = todas.slice(faltan ? Math.min(todas.indexOf(falta[0]), todas.length - 4) : 0).slice(0, 4); // desde el primero sin marcar
  const dia = (f) => {
    const v = puede(yo, f), d = new Date(`${f}T12:00:00`);
    return h('span', { class: 'cn-dia' + (v ? ` ${v}` : '') }, h('b', {}, String(d.getDate())), h('small', {}, d.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '')), h('i', {}, v === 'si' ? 'Puedo' : v === 'no' ? 'No' : '?'));
  };
  return h('button', { class: 'cn-domingos', onclick: () => app.nav('/disponibilidad') },
    h('span', { class: 'cn-domingos-t' }, h('span', {}, h('b', {}, '¿Qué domingos puedes?'), h('small', {}, faltan ? `${faltan === 1 ? 'Te falta 1' : `Te faltan ${faltan}`} para completar el semestre` : 'Semestre completo. Toca para cambiar')), icon('chevR', 18)),
    h('span', { class: 'cn-domingos-d' }, dias.map(dia)));
}
