// «Resumen del ministerio»: quién ha servido y qué se ha cantado. Sale de los servicios; no guarda nada.
import { h, iconBtn, segmented, cuantos, compartir } from '../ui.js';
import { resumen, haceCuanto, turnosDe } from '../historial.js';
import { localISO } from '../dates.js';
import { enLista } from '../roles.js';
import { avatar } from './persona.js';

export function resumenView(app) {
  const { store } = app, page = h('div', { class: 'cn-page' });
  let dias = 90;
  const barra = (n, max) => h('i', { class: 'cn-barra', 'aria-hidden': 'true' }, h('i', { style: { width: `${max ? (n / max) * 100 : 0}%` } }));
  const cancion = (s, texto) => h('button', { class: 'cn-rowbtn', onclick: () => app.nav(`/song/${s.id}`) }, h('div', {}, h('b', {}, s.title || 'Sin título'), h('small', {}, texto)));
  /** Para mandarlo al grupo: solo nombres, veces y canciones. */
  const texto = (r) => [`*Ministerio de Alabanza* · ${dias === 30 ? 'último mes' : dias === 90 ? 'últimos 3 meses' : 'último año'}`, cuantos(r.cultos, 'culto', 'cultos'),
    ...(r.gente.some((x) => x.veces) ? ['', '*Quién ha servido*', ...r.gente.filter((x) => x.veces).map(({ p, veces }) => `${p.name}: ${veces}`)] : []),
    ...(r.mas.length ? ['', '*Lo más cantado*', ...r.mas.slice(0, 5).map(({ s, veces }) => `${s.title || 'Sin título'} (${veces})`)] : [])].join('\n');
  function draw() {
    const r = resumen(store.setlists(), store.people(), store.songs(), dias), max = r.gente[0]?.veces || 0, tope = r.mas[0]?.veces || 0;
    const h3 = (t, nota) => [h('h3', { class: 'cn-h3' }, t), nota ? h('p', { class: 'cn-muted' }, nota) : null];
    const ha = r.gente.filter((x) => x.veces), no = r.cultos ? r.gente.filter((x) => !x.veces) : [];
    const ficha = (p) => () => app.nav(p.id === store.settings().yo ? '/yo' : `/persona/${p.id}`);
    const ultima = (p) => { const u = turnosDe(store.setlists(), p.id, localISO()).hechos[0]; return u ? `Sirvió por última vez ${haceCuanto(u.l.date)}` : 'Todavía no le ha tocado'; };
    page.replaceChildren(...[
      segmented([[30, 'Último mes'], [90, '3 meses'], [365, '1 año']], dias, (v) => { dias = v; draw(); }),
      h('p', { class: 'cn-cuenta' }, h('b', {}, String(r.cultos)), h('span', {}, r.cultos === 1 ? 'culto con lista o equipo' : 'cultos con lista o equipo')),
      ha.length ? [h3('Quién ha servido', 'Para repartir los turnos con justicia.'), h('div', { class: 'cn-list' }, ha.map(({ p, veces }) => h('button', { class: 'cn-rowbtn cn-barrafila', onclick: ficha(p) }, avatar(p), h('div', {}, h('b', {}, p.name), barra(veces, max)), h('span', { class: 'cn-num' }, String(veces)))))] : null,
      no.length && app.manda() ? [h3('A quién no hemos visto'), h('div', { class: 'cn-list' }, no.map(({ p }) => h('button', { class: 'cn-rowbtn', onclick: ficha(p) }, avatar(p), h('div', {}, h('b', {}, p.name), h('small', {}, [enLista(p.roles), ultima(p)].filter(Boolean).join(' · '))))))] : null,
      r.mas.length ? [h3('Lo más cantado'), h('div', { class: 'cn-list' }, r.mas.slice(0, 8).map(({ s, veces }) => h('button', { class: 'cn-rowbtn cn-barrafila', onclick: () => app.nav(`/song/${s.id}`) }, h('div', {}, h('b', {}, s.title || 'Sin título'), barra(veces, tope)), h('span', { class: 'cn-num' }, String(veces)))))] : null,
      r.dormidas.length ? [h3('Hace rato que no se canta'), h('div', { class: 'cn-list' }, r.dormidas.slice(0, 8).map(({ s, ultima }) => cancion(s, `La última ${haceCuanto(ultima)}`)))] : null,
      r.nunca.length && r.cultos ? [h3('Nunca en un servicio', `${cuantos(r.nunca.length, 'canción', 'canciones')} del cancionero.`), h('div', { class: 'cn-list' }, r.nunca.slice(0, 5).map((s) => cancion(s, s.artist || '')))] : null,
      r.cultos ? h('button', { class: 'cn-btn cn-resumenbtn', onclick: () => compartir(app, { title: 'Resumen del ministerio', text: texto(r) }, 'Resumen copiado') }, 'Compartir el resumen') : null,
      !r.cultos ? h('p', { class: 'cn-muted' }, 'Cuando pasen los primeros cultos con su lista y equipo, aquí aparece quién ha servido y qué se ha cantado.') : null,
    ].flat(2).filter(Boolean));
  }
  draw(); app.onCleanup(store.on(draw));
  return h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior !== undefined ? history.back() : app.nav('/team'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Resumen del ministerio'))), h('div', { class: 'cn-scroll' }, page));
}
