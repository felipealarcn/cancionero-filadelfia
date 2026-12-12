import { h, icon, iconBtn, norm, fmtDate } from '../ui.js';
import { formatKey } from '../chords.js';
import { newSongSheet } from './import.js';
import { sampleSongs } from '../seed.js';
import { localISO } from '../dates.js';

const MARK = (n = 30) => h('img', { class: 'cn-mark', src: new URL('../../assets/marca.svg', import.meta.url).href, width: n, height: n, alt: '' });

export function brandHeader(title, sub, actions) {
  return h('header', { class: 'cn-top home' }, MARK(), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, title), sub ? h('div', { class: 'cn-sub' }, sub) : null), actions);
}

export function libraryView(app) {
  const { store } = app;
  let q = '', tag = '', sort = 'title';
  const list = h('div', { class: 'cn-list songs' });
  const chips = h('div', { class: 'cn-chips' });
  const nextBox = h('div', { class: 'cn-nextwrap' });
  const search = h('input', { type: 'search', placeholder: 'Buscar canción, autor o etiqueta', 'aria-label': 'Buscar', oninput: (e) => { q = norm(e.target.value); draw(); } });
  const sortSel = h('select', { 'aria-label': 'Ordenar', onchange: (e) => { sort = e.target.value; draw(); } },
    h('option', { value: 'title' }, 'A–Z'), h('option', { value: 'recent' }, 'Recientes'), h('option', { value: 'key' }, 'Tono'));

  function drawNext() {
    const t = localISO();
    const next = [...store.setlists()].filter((l) => l.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0];
    nextBox.innerHTML = '';
    if (!next) return;
    const team = next.team || [], yes = team.filter((x) => x.status === 'yes').length;
    nextBox.append(h('a', { class: 'cn-next', href: `#/set/${next.id}`, onclick: (e) => { e.preventDefault(); app.nav(`/set/${next.id}`); } },
      icon('cal', 22),
      h('div', { class: 'cn-songinfo' }, h('small', {}, 'Próximo servicio'), h('b', {}, next.name || 'Servicio'),
        h('small', {}, [fmtDate(next.date), next.time].filter(Boolean).join(' · ')),
        h('small', {}, [`${next.items.length} ${next.items.length === 1 ? 'canción' : 'canciones'}`, team.length ? `${yes}/${team.length} confirmados` : ''].filter(Boolean).join(' · '))),
      icon('chevR', 18)));
  }

  function draw() {
    drawNext();
    const all = store.songs();
    const tags = [...new Set(all.flatMap((s) => s.tags || []))].sort();
    chips.innerHTML = '';
    if (tags.length) {
      chips.append(h('button', { class: 'cn-pill' + (tag ? '' : ' on'), onclick: () => { tag = ''; draw(); } }, 'Todas'));
      tags.forEach((t) => chips.append(h('button', { class: 'cn-pill' + (tag === t ? ' on' : ''), onclick: () => { tag = tag === t ? '' : t; draw(); } }, t)));
    }
    let rows = all.filter((s) => (!tag || (s.tags || []).includes(tag)) && (!q || norm([s.title, s.artist, ...(s.tags || [])].join(' ')).includes(q)));
    rows.sort(sort === 'recent' ? (a, b) => b.updatedAt - a.updatedAt : sort === 'key' ? (a, b) => (a.key || '').localeCompare(b.key || '') || a.title.localeCompare(b.title) : (a, b) => a.title.localeCompare(b.title, 'es'));
    list.innerHTML = '';
    if (!all.length) {
      list.append(h('div', { class: 'cn-empty' }, icon('music', 40), h('h3', {}, 'Tu cancionero está vacío'), h('p', {}, 'Agrega tu primera canción, pega una con acordes o importa un archivo.'),
        h('div', { class: 'cn-row center' }, h('button', { class: 'cn-btn primary', onclick: () => newSongSheet(app) }, 'Nueva canción'),
          h('button', { class: 'cn-btn', onclick: () => { sampleSongs().forEach((s) => store.saveSong(s)); } }, 'Cargar ejemplos'))));
      return;
    }
    if (!rows.length) { list.append(h('div', { class: 'cn-empty' }, h('p', {}, 'Nada coincide con tu búsqueda.'))); return; }
    const n = store.settings().notation;
    rows.forEach((s) => list.append(h('a', { class: 'cn-songrow', href: `#/song/${s.id}`, onclick: (e) => { e.preventDefault(); app.nav(`/song/${s.id}`); } },
      h('div', { class: 'cn-songinfo' }, h('b', {}, s.title || 'Sin título'), h('small', {}, [s.artist, (s.tags || []).slice(0, 2).join(', ')].filter(Boolean).join(' · '))),
      h('span', { class: 'cn-keybadge' }, formatKey(s.key, n)), s.bpm ? h('small', { class: 'cn-bpmsm' }, `${s.bpm}`) : null)));
  }

  const view = h('div', { class: 'cn-view' },
    brandHeader('Cancionero', `${store.songs().length} canciones · Iglesia Bautista Filadelfia`, iconBtn('plus', 'Nueva canción', () => newSongSheet(app))),
    h('div', { class: 'cn-scroll' }, nextBox, h('div', { class: 'cn-toolrow' }, h('div', { class: 'cn-searchbox' }, icon('search', 18), search), sortSel), chips, list),
    h('button', { class: 'cn-fab', 'aria-label': 'Nueva canción', onclick: () => newSongSheet(app) }, icon('plus', 24)));
  draw();
  app.onCleanup(store.on(() => { view.querySelector('.cn-sub').textContent = `${store.songs().length} canciones · Iglesia Bautista Filadelfia`; draw(); }));
  return view;
}
