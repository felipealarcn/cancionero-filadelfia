import { h, icon, iconBtn, sheet, segmented, toggle, copyText, download, field } from '../ui.js';
import { buildChart, renderChart } from '../chart.js';
import { resolveArr } from '../store.js';
import { exportChordPro, toPlainChart } from '../chordpro.js';
import { KEYS_MAJOR, KEYS_MINOR, keyInfo, transposeKey, formatKey, diatonic, scaleNotes } from '../chords.js';
import { TapTempo } from '../audio.js';
import { encodeShare } from '../store.js';
import { addToSetlistSheet } from './setlist.js';
import { addScoreSheet } from './scores.js';
import { descargarTodas } from '../partituras.js';

/** ctx: {setlist, index} cuando se abre desde un servicio (modo presentar). */
export function songView(app, id, ctx = {}) {
  const { store, root } = app;
  const song = store.song(id);
  if (!song) return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Canción no encontrada.', h('button', { class: 'cn-btn', onclick: () => app.nav('/') }, 'Volver')));
  const item = ctx.setlist ? ctx.setlist.items[ctx.index] : null;
  let arr = resolveArr(song, item?.arrId);
  const S = store.settings();
  let key = item?.key || arr.key || song.key;
  let capo = item?.capo ?? arr.capo ?? 0;
  const notation = () => store.settings().notation;

  const title = h('div', { class: 'cn-title' });
  const sub = h('div', { class: 'cn-sub' });
  const info = h('div', { class: 'cn-info' });
  const chartHost = h('div', { class: 'cn-chart-host' });
  const keyChip = h('button', { class: 'cn-chip-btn', onclick: () => openKey(), 'aria-label': 'Elegir tono' });
  const capoChip = h('button', { class: 'cn-chip-btn', onclick: () => openKey(), 'aria-label': 'Cejilla' });
  const scroller = h('div', { class: 'cn-scroll' }, info, chartHost, h('div', { class: 'cn-endpad' }));
  const scrollBtn = h('button', { class: 'cn-iconbtn', 'aria-label': 'Scroll automático', onclick: () => toggleScroll() }, icon('play'));
  const toolsBtn = h('button', { class: 'cn-iconbtn', 'aria-label': 'Metrónomo y pad', onclick: () => openTools() }, icon('metro'));
  const view = h('div', { class: 'cn-view cn-songview' });

  const applyPrefs = () => {
    const s = store.settings();
    view.style.setProperty('--cn-fs', s.fontSize + 'px');
    view.classList.toggle('cols2', s.columns === 2);
  };

  function draw() {
    const s = store.settings();
    const chart = buildChart(song, arr, { key, capo, notation: s.notation, nashville: s.nashville, repeats: s.repeats });
    chartHost.innerHTML = '';
    chartHost.append(renderChart(chart, { showChords: s.showChords, showNotes: s.showNotes }));
    title.textContent = song.title || 'Sin título';
    const meta = [song.artist, song.time].filter(Boolean).join(' · ');
    sub.textContent = meta;
    keyChip.textContent = 'Tono ' + formatKey(key, s.notation);
    capoChip.textContent = capo ? `Cejilla ${capo}` : 'Cejilla';
    capoChip.classList.toggle('on', !!capo);
    info.innerHTML = '';
    const bits = store.scoresOf(song.id).map((p) => h('button', { class: 'cn-tag cn-scoretag', onclick: () => app.nav(`/score/${p.id}`) }, icon('book', 14), `Partitura · ${p.instrument}`));
    if (song.arrangements.length > 1 || arr.name) bits.push(h('button', { class: 'cn-tag', onclick: () => openVersions() }, icon('list', 14), arr.name || 'Versión'));
    if (capo) bits.push(h('span', { class: 'cn-tag' }, `Formas en ${formatKey(chart.shapesKey, s.notation)}`));
    if (arr.lead) bits.push(h('span', { class: 'cn-tag' }, icon('mic', 14), arr.lead));
    const bpm = arr.bpm || song.bpm;
    if (bpm) bits.push(h('span', { class: 'cn-tag' }, `♩ ${bpm}`));
    info.append(...bits);
    const note = [item?.note, arr.notes, song.notes].filter(Boolean);
    if (s.showNotes && note.length) info.append(h('div', { class: 'cn-notebox' }, note.map((n) => h('p', {}, n))));
    if (app.pad.on) app.pad.start(key);
    posLabel();
  }

  // ---- Barra superior
  const back = iconBtn('back', 'Volver', () => (ctx.setlist ? app.nav(`/set/${ctx.setlist.id}`) : history.length > 1 ? history.back() : app.nav('/')));
  const pos = h('span', { class: 'cn-pos' });
  const posLabel = () => { pos.textContent = ctx.setlist ? `${ctx.index + 1} / ${ctx.setlist.items.length}` : ''; };
  const top = h('header', { class: 'cn-top' }, back, h('div', { class: 'cn-titlewrap' }, title, sub), pos,
    iconBtn('edit', 'Editar', () => app.nav(`/song/${id}/edit`)), iconBtn('more', 'Más opciones', () => openMore()));

  // ---- Barra inferior
  const step = (d) => { key = transposeKey(key, d); draw(); };
  const fs = (d) => { store.setSetting('fontSize', Math.min(44, Math.max(13, store.settings().fontSize + d))); applyPrefs(); };
  const bar = h('footer', { class: 'cn-bar' },
    iconBtn('minus', 'Bajar un semitono', () => step(-1)), keyChip, iconBtn('plus', 'Subir un semitono', () => step(1)), capoChip,
    scrollBtn, toolsBtn, iconBtn('sliders', 'Vista', () => openView()));

  // ---- Scroll automático
  let raf = 0, scrolling = false, pos0 = 0, last = 0;
  function toggleScroll(force) {
    scrolling = force ?? !scrolling;
    scrollBtn.innerHTML = ''; scrollBtn.append(icon(scrolling ? 'pause' : 'play'));
    scrollBtn.classList.toggle('on', scrolling);
    cancelAnimationFrame(raf);
    if (!scrolling) return;
    pos0 = scroller.scrollTop; last = performance.now();
    const loop = (t) => {
      const dt = (t - last) / 1000; last = t;
      pos0 += store.settings().scrollSpeed * dt; scroller.scrollTop = pos0;
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) { toggleScroll(false); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  scroller.addEventListener('touchstart', () => { if (scrolling) toggleScroll(false); }, { passive: true });

  // ---- Hojas
  function openKey() {
    const minor = keyInfo(song.key)?.minor;
    const list = minor ? KEYS_MINOR : KEYS_MAJOR;
    const body = h('div', { class: 'cn-stack' });
    const render = () => {
      body.innerHTML = '';
      const s = store.settings();
      const cur = keyInfo(key);
      const grid = h('div', { class: 'cn-keygrid' }, list.map((k) => h('button', { class: 'cn-key' + (keyInfo(k).semi === cur.semi ? ' on' : ''), onclick: () => { key = k; draw(); render(); } }, formatKey(k, s.notation))));
      const capoRow = h('div', { class: 'cn-row between' }, h('b', {}, 'Cejilla'),
        h('div', { class: 'cn-stepper' }, iconBtn('minus', 'Menos', () => { capo = Math.max(0, capo - 1); draw(); render(); }), h('span', {}, capo || 'Sin'), iconBtn('plus', 'Más', () => { capo = Math.min(11, capo + 1); draw(); render(); })));
      const shapes = transposeKey(key, -capo);
      const sc = diatonic(key, s.notation);
      const scale = h('div', { class: 'cn-scale' }, sc.map((d) => h('div', { class: 'cn-deg' }, h('small', {}, d.deg), h('b', {}, d.chord))));
      const save = h('button', { class: 'cn-btn primary', onclick: () => {
        if (item) { item.key = key; item.capo = capo; store.saveSetlist(ctx.setlist); app.toast('Tono guardado en este servicio'); }
        else { arr.key = key; arr.capo = capo; store.saveSong(song); app.toast('Tono guardado en esta versión'); }
      } }, item ? 'Guardar en este servicio' : 'Guardar en esta versión');
      body.append(
        h('p', { class: 'cn-muted' }, `Original en ${formatKey(song.key, s.notation)}. Tocas en ${formatKey(key, s.notation)}${capo ? ` con cejilla ${capo} (formas en ${formatKey(shapes, s.notation)})` : ''}.`),
        grid, capoRow,
        h('div', {}, h('b', {}, `Escala de ${formatKey(key, s.notation)}`), h('p', { class: 'cn-muted' }, scaleNotes(key, s.notation).join(' · ')), scale),
        save);
    };
    render();
    sheet(root, { title: 'Tono y escala', content: body });
  }

  function openView() {
    let fsl;
    const s = () => store.settings();
    const set = (k, v) => { store.setSetting(k, v); applyPrefs(); draw(); };
    sheet(root, {
      title: 'Vista',
      content: h('div', { class: 'cn-stack' },
        h('div', {}, h('b', {}, 'Notación'), segmented([['abc', 'C D E'], ['latin', 'Do Re Mi']], s().notation, (v) => set('notation', v))),
        h('div', { class: 'cn-row between' }, h('b', {}, 'Tamaño de letra'), h('div', { class: 'cn-stepper' }, iconBtn('minus', 'Más chica', () => { fs(-2); fsl.textContent = store.settings().fontSize; }), (fsl = h('span', {}, s().fontSize)), iconBtn('plus', 'Más grande', () => { fs(2); fsl.textContent = store.settings().fontSize; }))),
        toggle('Mostrar acordes', s().showChords, (v) => set('showChords', v)),
        toggle('Grados (números) en vez de acordes', s().nashville, (v) => set('nashville', v)),
        toggle('Notas de la versión', s().showNotes, (v) => set('showNotes', v)),
        h('div', {}, h('b', {}, 'Repeticiones'), segmented([['label', 'Solo título'], ['full', 'Completas']], s().repeats, (v) => set('repeats', v))),
        h('div', {}, h('b', {}, 'Columnas'), segmented([[1, '1'], [2, '2']], s().columns, (v) => set('columns', v))),
        h('div', {}, h('b', {}, 'Tema'), segmented([['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']], s().theme, (v) => { store.setSetting('theme', v); app.applyTheme(); }))),
    });
  }

  function openVersions() {
    const s = sheet(root, { title: 'Versiones', content: h('div', { class: 'cn-list' }, song.arrangements.map((a) => h('button', { class: 'cn-rowbtn' + (a.id === arr.id ? ' on' : ''), onclick: () => { arr = a; key = a.key || song.key; capo = a.capo || 0; draw(); s.close(); } },
      h('div', {}, h('b', {}, a.name), h('small', {}, [formatKey(a.key || song.key, notation()), a.lead].filter(Boolean).join(' · '))), a.id === arr.id ? icon('check') : null))) });
  }

  function openTools() {
    const m = app.metro, pad = app.pad, tap = new TapTempo();
    m.bpm = arr.bpm || song.bpm || m.bpm;
    const body = h('div', { class: 'cn-stack' });
    const dots = h('div', { class: 'cn-dots' });
    const render = () => {
      body.innerHTML = '';
      dots.innerHTML = ''; for (let i = 0; i < m.beats; i++) dots.append(h('i', { class: 'cn-dot' }));
      m.onBeat = (i) => { dots.childNodes.forEach((d, j) => d.classList.toggle('on', j === i)); };
      body.append(
        h('div', { class: 'cn-card' }, h('b', {}, 'Metrónomo'),
          h('div', { class: 'cn-row between' }, h('div', { class: 'cn-stepper' }, iconBtn('minus', 'Menos', () => { m.setBpm(m.bpm - 1); render(); }), h('span', { class: 'cn-bpm' }, m.bpm), iconBtn('plus', 'Más', () => { m.setBpm(m.bpm + 1); render(); })),
            h('button', { class: 'cn-btn', onclick: () => { const t = tap.tap(); if (t) { m.setBpm(t); render(); } } }, 'Tap tempo')),
          h('div', { class: 'cn-row between' }, h('span', {}, 'Tiempos'), segmented([[3, '3'], [4, '4'], [6, '6']], m.beats, (v) => { m.beats = v; render(); })),
          dots,
          h('button', { class: 'cn-btn ' + (m.running ? 'danger' : 'primary'), onclick: () => { m.running ? m.stop() : m.start(); render(); } }, m.running ? 'Detener' : 'Iniciar')),
        h('div', { class: 'cn-card' }, h('b', {}, 'Pad de fondo'), h('p', { class: 'cn-muted' }, `Suena en el tono ${formatKey(key, notation())} y cambia solo con un cruce suave cuando cambias de tono o de canción.`),
          h('div', { class: 'cn-row between' }, h('button', { class: 'cn-btn ' + (pad.on ? 'danger' : 'primary'), onclick: () => { pad.on ? pad.stop() : pad.start(key); render(); } }, pad.on ? 'Apagar pad' : 'Encender pad'),
            h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: pad.volume, 'aria-label': 'Volumen del pad', oninput: (e) => pad.setVolume(+e.target.value) }))),
        h('div', { class: 'cn-card' }, h('b', {}, 'Velocidad del scroll'),
          h('input', { type: 'range', min: 8, max: 90, step: 1, value: store.settings().scrollSpeed, 'aria-label': 'Velocidad de scroll', oninput: (e) => store.setSetting('scrollSpeed', +e.target.value) })));
    };
    render();
    sheet(root, { title: 'Metrónomo, pad y scroll', content: body, onClose: () => { if (!m.running) m.onBeat = null; } });
  }

  function openMore() {
    const s = sheet(root, {
      title: song.title,
      content: h('div', { class: 'cn-list' },
        menu('edit', 'Editar canción', () => app.nav(`/song/${id}/edit`)),
        menu('book', 'Agregar partitura', () => addScoreSheet(app, { songId: song.id })),
        menu('cal', 'Añadir a un servicio', () => addToSetlistSheet(app, song.id)),
        menu('copy', 'Copiar con acordes (texto)', async () => { const c = buildChart(song, arr, { key, capo, notation: notation(), repeats: 'full' }); await copyText(toPlainChart(c)); app.toast('Copiada'); }),
        menu('download', 'Descargar ChordPro', () => download(`${song.title || 'cancion'}.cho`, exportChordPro(song, arr))),
        menu('share', 'Compartir enlace', async () => { const code = await encodeShare(store.exportSong(song.id)); const url = location.href.split('#')[0] + '#/import/' + code; if (navigator.share) { try { await navigator.share({ title: song.title, url }); return; } catch {} } await copyText(url); app.toast('Enlace copiado'); }),
        menu('copy', 'Duplicar', () => { const c = store.duplicateSong(song.id); app.nav(`/song/${c.id}`); }),
        menu('trash', 'Eliminar', async () => { if (await app.confirm({ title: 'Eliminar canción', text: `Se eliminará «${song.title}» de tu cancionero y de los servicios.`, ok: 'Eliminar', danger: true })) { store.removeSong(song.id); app.nav('/'); } }, true)),
    });
    function menu(ic, label, fn, danger) { return h('button', { class: 'cn-rowbtn' + (danger ? ' danger' : ''), onclick: () => { s.close(); fn(); } }, icon(ic), h('span', {}, label)); }
  }

  // ---- Modo presentar (en un servicio)
  const nav = ctx.setlist ? h('div', { class: 'cn-playnav' },
    h('button', { class: 'cn-btn', disabled: ctx.index === 0, onclick: () => go(-1) }, icon('chevL', 18), 'Anterior'),
    h('button', { class: 'cn-btn', onclick: () => app.nav(`/set/${ctx.setlist.id}`) }, icon('list', 18), 'Lista'),
    h('button', { class: 'cn-btn primary', disabled: ctx.index >= ctx.setlist.items.length - 1, onclick: () => go(1) }, 'Siguiente', icon('chevR', 18))) : null;
  function go(d) {
    const i = ctx.index + d;
    if (i >= 0 && i < ctx.setlist.items.length) app.nav(`/set/${ctx.setlist.id}/play/${i}`);
  }

  view.append(...[top, nav, scroller, bar].filter(Boolean));
  app.onCleanup(store.on(draw));
  descargarTodas(store.scoresOf(song.id), app.cloud);
  applyPrefs(); draw();

  // Teclado y pedal bluetooth (flechas / PageUp / PageDown / espacio)
  const onKey = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (ctx.setlist && (e.key === 'ArrowRight')) { e.preventDefault(); go(1); }
    else if (ctx.setlist && (e.key === 'ArrowLeft')) { e.preventDefault(); go(-1); }
    else if (e.key === 'PageDown' || (!ctx.setlist && e.key === 'ArrowDown' && e.altKey)) { e.preventDefault(); scroller.scrollBy({ top: scroller.clientHeight * 0.85, behavior: 'smooth' }); }
    else if (e.key === 'PageUp') { e.preventDefault(); scroller.scrollBy({ top: -scroller.clientHeight * 0.85, behavior: 'smooth' }); }
    else if (e.key === ' ') { e.preventDefault(); toggleScroll(); }
  };
  document.addEventListener('keydown', onKey);
  let sx = 0, sy = 0;
  if (ctx.setlist) {
    scroller.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    scroller.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 90 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  let lock = null;
  navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
  app.onCleanup(() => { document.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); lock?.release?.().catch(() => {}); });
  return view;
}
