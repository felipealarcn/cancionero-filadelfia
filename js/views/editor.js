import { h, icon, iconBtn, field, debounce, sheet, segmented } from '../ui.js';
import { tapEditor, copiarAcordes } from '../tocar-acordes.js';
import { uid, importPlainText, sectionKind } from '../chordpro.js';
import { blankSong, setSongKey } from '../store.js';
import { buildChart, renderChart } from '../chart.js';
import { KEYS_MAJOR, KEYS_MINOR, diatonic, formatKey } from '../chords.js';

const QUICK = [['Intro', 'Intro'], ['Verso', 'Verso'], ['Pre-coro', 'Pre-coro'], ['Coro', 'Coro'], ['Puente', 'Puente'], ['Instrumental', 'Instrumental'], ['Final', 'Final']];

const hasChord = (t) => /\[[^\]]+\]/.test(t);
let mode = 'tocar'; // se recuerda mientras la app está abierta

export function editorView(app, id, startTab) {
  const { store } = app;
  const song = store.song(id);
  if (!song) return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Canción no encontrada.'));
  let tab = startTab === 'letra' || song.sections.length || song.title ? 'letra' : 'datos';
  let curArr = song.arrangements.find((a) => a.id === song.defaultArr) || song.arrangements[0];
  let activeTa = null;
  let copyDraws = [];
  // Solo se guarda si algo cambió: entrar y salir no debe pisar lo que otro haya hecho.
  let sucio = false;
  const guardar = () => { if (!sucio) return; sucio = false; if (store.song(song.id)) store.saveSong(song); };
  const luego = debounce(guardar, 350);
  const save = () => { sucio = true; luego(); };
  app.editando = () => sucio;
  const nueva = !song.title.trim() && !song.sections.some((s) => s.text.trim());
  // Se abrió directo en el editor y recién llegó la canción de la base: se muestra lo nuevo.
  app.onCleanup(store.onRemote((claves) => { if (claves.has(`song:${id}`) && !sucio) setTimeout(() => app.recargar()); }));
  const body = h('div', { class: 'cn-scroll' });
  const n = () => store.settings().notation;

  const tabs = h('nav', { class: 'cn-tabs2' });
  const TABS = [['datos', 'Datos'], ['letra', 'Letra y acordes'], ['orden', 'Orden'], ['vista', 'Vista previa']];
  function drawTabs() { tabs.innerHTML = ''; TABS.forEach(([k, l]) => tabs.append(h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; render(); } }, l))); }

  const top = h('header', { class: 'cn-top' }, iconBtn('back', 'Listo', () => finish()),
    h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, song.title ? 'Editar canción' : 'Canción nueva'), h('div', { class: 'cn-sub', id: 'savedmsg' }, 'Se guarda solo')),
    h('button', { class: 'cn-btn primary sm', onclick: () => finish() }, 'Listo'));

  function finish() {
    guardar();
    // Vuelve a donde estaba (la canción o el servicio), sin dejar el editor en el camino.
    if (app.anterior === `/song/${song.id}` || /^\/set\/[^/]+\/play\//.test(app.anterior || '')) history.back();
    else app.reemplazar(`/song/${song.id}`);
  }

  // ---------- Datos
  function renderDatos() {
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR];
    const keySel = h('select', { onchange: (e) => { setSongKey(song, e.target.value); save(); } },
      keys.map((k) => h('option', { value: k, selected: k === song.key }, formatKey(k, n()))));
    const timeSel = h('select', { onchange: (e) => { song.time = e.target.value; save(); } }, ['4/4', '3/4', '6/8', '2/4', '12/8', '5/4'].map((t) => h('option', { value: t, selected: t === song.time }, t)));
    body.append(h('div', { class: 'cn-page cn-stack' },
      field('Título', h('input', { value: song.title, placeholder: 'Nombre de la canción', autocomplete: 'off', oninput: (e) => { song.title = e.target.value; save(); } })),
      field('Autor / grupo', h('input', { value: song.artist, placeholder: 'Quién la escribió o la canta', autocomplete: 'off', oninput: (e) => { song.artist = e.target.value; save(); } })),
      h('div', { class: 'cn-grid3' },
        field('Tono original', keySel),
        field('BPM', h('input', { type: 'number', inputmode: 'numeric', min: 30, max: 240, value: song.bpm || '', oninput: (e) => { song.bpm = +e.target.value || 0; save(); } })),
        field('Compás', timeSel)),
      h('p', { class: 'cn-muted cn-pista' }, 'El tono en que están escritos los acordes.'),
      field('Etiquetas', h('input', { value: (song.tags || []).join(', '), placeholder: 'adoración, himno, navidad…', autocomplete: 'off', oninput: (e) => { song.tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); save(); } }), 'Separadas por coma'),
      field('Enlace de referencia', h('input', { type: 'url', value: song.link || '', placeholder: 'YouTube, Spotify…', oninput: (e) => { song.link = e.target.value; save(); } })),
      field('Notas generales', h('textarea', { rows: 3, value: song.notes || '', placeholder: 'Detalles que todos deben saber', oninput: (e) => { song.notes = e.target.value; save(); } }))));
  }

  // ---------- Letra y acordes
  function insertAtCursor(text) {
    const ta = activeTa; if (!ta) { app.toast('Toca primero la letra donde quieres el acorde'); return; }
    const a = ta.selectionStart, b = ta.selectionEnd;
    ta.setRangeText(`[${text}]`, a, b, 'end'); ta.focus(); ta.dispatchEvent(new Event('input'));
  }
  function addSection(name) {
    const count = song.sections.filter((s) => sectionKind(s.name) === sectionKind(name)).length;
    const label = ['Verso', 'Coro', 'Puente', 'Pre-coro'].includes(name) && count ? `${name} ${count + 1}` : name === 'Verso' ? 'Verso 1' : name;
    const sec = { id: uid(), name: label, text: '' };
    mode = 'escribir';
    song.sections.push(sec);
    const a = song.arrangements.find((x) => x.id === song.defaultArr) || song.arrangements[0];
    a?.order.push({ s: sec.id, note: '' });
    save(); render();
    setTimeout(() => body.querySelector(`[data-sec="${sec.id}"] textarea`)?.focus(), 50);
  }
  function modeRow() {
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR];
    return h('div', { class: 'cn-row between wrap' },
      segmented([['tocar', 'Tocar la letra'], ['escribir', 'Escribir']], mode, (v) => { mode = v; setTimeout(render); }),
      h('label', { class: 'cn-row' }, h('span', { class: 'cn-muted' }, 'Tono'),
        h('select', { onchange: (e) => { setSongKey(song, e.target.value); save(); render(); } }, keys.map((k) => h('option', { value: k, selected: k === song.key }, formatKey(k, n()))))));
  }
  // Poner acordes tocando las sílabas; la letra se corrige en «Escribir».
  function renderTocar() {
    const wrap = h('div', { class: 'cn-page cn-stack' }, modeRow(),
      h('p', { class: 'cn-muted' }, 'Elige el tono, toca la sílaba donde cambia el acorde y luego el acorde.'));
    const recientes = [...new Set(song.sections.flatMap((s) => [...s.text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])))].slice(0, 8);
    song.sections.forEach((sec) => {
      const ed = tapEditor({ text: sec.text, key: song.key, notation: n(), recientes, onChange: (t) => { sec.text = t; save(); copyDraws.forEach((f) => f()); } });
      const copy = h('div', { class: 'cn-chips wrap' });
      const drawCopy = () => {
        copy.innerHTML = '';
        const from = song.sections.filter((s) => s !== sec && hasChord(s.text) && sectionKind(s.name) === sectionKind(sec.name));
        if (!hasChord(sec.text)) from.slice(0, 3).forEach((s) => copy.append(h('button', { class: 'cn-pill', onclick: () => { sec.text = copiarAcordes(s.text, sec.text); ed.setText(sec.text); save(); drawCopy(); app.toast('Acordes copiados: revisa que calcen'); } }, `Copiar acordes de ${s.name}`)));
      };
      drawCopy(); copyDraws.push(drawCopy);
      wrap.append(h('section', { class: 'cn-card sec', 'data-sec': sec.id }, h('span', { class: 'cn-chip k-' + sectionKind(sec.name) }, sec.name), copy, ed.el));
    });
    body.append(wrap);
  }
  function renderLetra() {
    if (mode === 'tocar' && song.sections.some((s) => s.text.trim())) { renderTocar(); return; }
    const wrap = h('div', { class: 'cn-page cn-stack' });
    if (song.sections.length) wrap.append(modeRow());
    const pal = h('div', { class: 'cn-palette', 'aria-label': 'Acordes del tono' },
      h('span', { class: 'cn-muted' }, 'Toca para insertar un acorde'),
      diatonic(song.key, n()).map((d) => h('button', { class: 'cn-pchip', onmousedown: (e) => e.preventDefault(), onclick: () => insertAtCursor(d.chord) }, h('small', {}, d.deg), d.chord)),
      h('button', { class: 'cn-pchip', onmousedown: (e) => e.preventDefault(), onclick: () => insertAtCursor('N.C.') }, 'N.C.'));
    wrap.append(pal);
    song.sections.forEach((sec, i) => {
      const ta = h('textarea', { class: 'cn-mono', spellcheck: 'false', value: sec.text, placeholder: 'Escribe la letra y pon los acordes entre corchetes:\n[G]Sublime [C]gracia', rows: Math.max(3, sec.text.split('\n').length),
        onfocus: () => { activeTa = ta; }, oninput: () => { sec.text = ta.value; crecer([ta]); save(); } });
      const nameIn = h('input', { class: 'cn-secname', value: sec.name, list: 'cn-secnames', 'aria-label': 'Nombre de la sección', oninput: (e) => { sec.name = e.target.value; save(); } });
      wrap.append(h('section', { class: 'cn-card sec', 'data-sec': sec.id },
        h('div', { class: 'cn-row between' }, nameIn, h('div', { class: 'cn-row tight' },
          iconBtn('up', 'Subir sección', () => move(i, -1)), iconBtn('down', 'Bajar sección', () => move(i, 1)), iconBtn('copy', 'Duplicar sección', () => dup(i)), iconBtn('trash', 'Eliminar sección', () => del(i), 'danger'))), ta));
    });
    wrap.append(h('datalist', { id: 'cn-secnames' }, ['Intro', 'Verso 1', 'Verso 2', 'Pre-coro', 'Coro', 'Puente', 'Instrumental', 'Final'].map((v) => h('option', { value: v }))));
    wrap.append(h('div', { class: 'cn-card' }, h('b', {}, 'Agregar sección'), h('div', { class: 'cn-chips wrap' }, QUICK.map(([v, l]) => h('button', { class: 'cn-pill', onclick: () => addSection(v) }, '+ ' + l))),
      h('button', { class: 'cn-btn', onclick: () => pasteInto() }, icon('copy', 18), 'Pegar canción completa')));
    body.append(wrap);
    requestAnimationFrame(() => crecer());
  }
  /** Cada cuadro mide lo que su letra: las líneas largas bajan en vez de cortarse. */
  function crecer(cuales = body.querySelectorAll('.cn-card.sec textarea')) {
    const y = body.scrollTop;
    cuales.forEach((ta) => { ta.rows = 3; ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; });
    body.scrollTop = y;
  }
  function move(i, d) { const j = i + d; if (j < 0 || j >= song.sections.length) return; [song.sections[i], song.sections[j]] = [song.sections[j], song.sections[i]]; save(); render(); }
  function dup(i) { const s = song.sections[i]; const c = { id: uid(), name: s.name + ' (copia)', text: s.text }; song.sections.splice(i + 1, 0, c); save(); render(); }
  async function del(i) {
    const s = song.sections[i];
    if (s.text.trim() && !(await app.confirm({ title: 'Eliminar sección', text: `Se borrará «${s.name}» y saldrá del orden.`, ok: 'Eliminar', danger: true }))) return;
    song.sections.splice(i, 1); song.arrangements.forEach((a) => { a.order = a.order.filter((o) => o.s !== s.id); }); save(); render();
  }
  function pasteInto() {
    const ta = h('textarea', { rows: 12, class: 'cn-mono', spellcheck: 'false', placeholder: 'Pega aquí…' });
    const s = sheet(app.root, { title: 'Pegar canción completa', wide: true, content: h('div', { class: 'cn-stack' },
      h('p', { class: 'cn-muted' }, 'Se agregan las secciones al final y al orden de la versión predeterminada.'), ta,
      h('button', { class: 'cn-btn primary', onclick: () => {
        const r = importPlainText(ta.value); if (!r.sections.length) { app.toast('No encontré texto'); return; }
        song.sections.push(...r.sections);
        const a = song.arrangements.find((x) => x.id === song.defaultArr) || song.arrangements[0]; a.order.push(...r.order);
        if (!song.title) song.key = r.key || song.key;
        save(); s.close(); render();
      } }, 'Agregar')) });
  }

  // ---------- Orden / versiones
  function renderOrden() {
    const wrap = h('div', { class: 'cn-page cn-stack' });
    const vers = h('div', { class: 'cn-chips wrap' }, song.arrangements.map((a) => h('button', { class: 'cn-pill' + (a === curArr ? ' on' : ''), onclick: () => { curArr = a; render(); } }, a.name + (a.id === song.defaultArr ? ' ★' : ''))),
      h('button', { class: 'cn-pill', onclick: () => { const c = JSON.parse(JSON.stringify(curArr)); c.id = uid(); c.name = 'Versión nueva'; song.arrangements.push(c); curArr = c; save(); render(); } }, icon('plus', 16), 'Nueva versión'));
    wrap.append(h('p', { class: 'cn-muted' }, 'Una versión es cómo la cantan: el orden de las secciones, el tono, la cejilla y las notas. Puedes tener una para el domingo, otra para jóvenes…'), vers);
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR];
    wrap.append(h('div', { class: 'cn-card cn-stack' },
      field('Nombre de la versión', h('input', { value: curArr.name, oninput: (e) => { curArr.name = e.target.value; save(); } })),
      h('div', { class: 'cn-grid3' },
        field('Tono', h('select', { onchange: (e) => { curArr.key = e.target.value; song.keyOk = true; save(); } }, keys.map((k) => h('option', { value: k, selected: k === curArr.key }, formatKey(k, n()))))),
        field('Cejilla', h('select', { onchange: (e) => { curArr.capo = +e.target.value; save(); } }, Array.from({ length: 8 }, (_, i) => h('option', { value: i, selected: i === (curArr.capo || 0) }, i || 'Sin')))),
        field('BPM', h('input', { type: 'number', inputmode: 'numeric', value: curArr.bpm || '', oninput: (e) => { curArr.bpm = +e.target.value || 0; save(); } }))),
      field('Quién dirige / voz', h('input', { value: curArr.lead || '', placeholder: 'Ej. Voz: Ana', oninput: (e) => { curArr.lead = e.target.value; save(); } })),
      field('Notas de la versión', h('textarea', { rows: 2, value: curArr.notes || '', placeholder: 'Dinámicas, quién entra cuándo…', oninput: (e) => { curArr.notes = e.target.value; save(); } })),
      h('div', { class: 'cn-row wrap' },
        curArr.id !== song.defaultArr ? h('button', { class: 'cn-btn', onclick: () => { song.defaultArr = curArr.id; save(); render(); } }, 'Hacer predeterminada') : null,
        song.arrangements.length > 1 ? h('button', { class: 'cn-btn danger', onclick: () => { song.arrangements = song.arrangements.filter((a) => a !== curArr); if (song.defaultArr === curArr.id) song.defaultArr = song.arrangements[0].id; curArr = song.arrangements[0]; save(); render(); } }, 'Eliminar versión') : null)));
    const list = h('div', { class: 'cn-card cn-stack' }, h('b', {}, 'Orden en que se canta'));
    if (!curArr.order.length) list.append(h('p', { class: 'cn-muted' }, 'Aún no hay secciones en el orden. Agrégalas abajo.'));
    curArr.order.forEach((o, i) => {
      const sec = song.sections.find((s) => s.id === o.s);
      if (!sec) return;
      list.append(h('div', { class: 'cn-orderrow' },
        h('span', { class: 'cn-num' }, i + 1), h('span', { class: 'cn-chip k-' + sectionKind(sec.name) }, sec.name),
        h('input', { class: 'cn-ordernote', value: o.note || '', placeholder: 'Nota', 'aria-label': 'Nota', oninput: (e) => { o.note = e.target.value; save(); } }),
        iconBtn('up', 'Subir', () => mv(i, -1)), iconBtn('down', 'Bajar', () => mv(i, 1)), iconBtn('x', 'Quitar', () => { curArr.order.splice(i, 1); save(); render(); })));
    });
    list.append(h('div', {}, h('small', { class: 'cn-muted' }, 'Agregar al orden:'), h('div', { class: 'cn-chips wrap' }, song.sections.map((s) => h('button', { class: 'cn-pill', onclick: () => { curArr.order.push({ s: s.id, note: '' }); save(); render(); } }, '+ ' + s.name)))));
    wrap.append(list); body.append(wrap);
  }
  function mv(i, d) { const j = i + d, o = curArr.order; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; save(); render(); }

  function renderVista() {
    const chart = buildChart(song, curArr, { notation: n(), repeats: 'full' });
    body.append(h('div', { class: 'cn-page' }, h('p', { class: 'cn-muted' }, `Versión «${curArr.name}» en ${formatKey(chart.playKey, n())}`), renderChart(chart, { showChords: true })));
  }

  function render() { activeTa = null; copyDraws = []; drawTabs(); body.innerHTML = ''; ({ datos: renderDatos, letra: renderLetra, orden: renderOrden, vista: renderVista })[tab](); }
  const view = h('div', { class: 'cn-view cn-editor' }, top, tabs, body);
  render();
  const alGirar = () => crecer();
  window.addEventListener('resize', alGirar); app.onCleanup(() => window.removeEventListener('resize', alGirar));
  app.onCleanup(() => {
    const empty = !song.title.trim() && !song.sections.some((s) => s.text.trim());
    if (empty && nueva) store.removeSong(song.id); else guardar();
  });
  return view;
}

export function newSongRoute(app) {
  const s = blankSong({ title: '' });
  app.store.saveSong(s);
  return s.id;
}
