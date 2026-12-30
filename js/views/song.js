import { esperando } from './library.js';
import { direccion } from '../mudanza.js';
import { h, icon, iconBtn, conNombre, sheet, segmented, toggle, copiar, compartir, download, field, despierta, borrar, fmtDate } from '../ui.js';
import { buildChart, renderChart } from '../chart.js';
import { resolveArr, knowsKey, marcarDato, setSongKey } from '../store.js';
import { exportChordPro, toPlainChart } from '../chordpro.js';
import { KEYS_MAJOR, KEYS_MINOR, keyInfo, transposeKey, formatKey, diatonic, scaleNotes } from '../chords.js';
import { TapTempo } from '../audio.js';
import { Oidor, pasos } from '../escuchar.js';
import { encodeShare } from '../store.js';
import { addToSetlistSheet, printSet } from './setlist.js';
import { addScoreSheet } from './scores.js';
import { descargarTodas, esDeMiRol } from '../partituras.js';
import { chordSheet } from './acorde.js';
import { liveSheet, liveLabel } from './envivo.js';
import { tieneAcordes, vecesCantada, tonosPorVoz, haceCuanto, tonoDelProximo } from '../historial.js';
import { durTexto, leerDur } from '../duracion.js';
import { videosDe, idYouTube } from '../videos.js';
import { videosSheet } from './videos.js';
import { audiosDe } from '../audios.js';
import { historiaSheet } from './historia.js';
import { tildesSheet } from './tildes.js';
import { sugerencias } from '../tildes.js';
import { corto, soloCanta } from '../roles.js';
import { puedeArmar } from '../permisos.js';
import { localISO } from '../dates.js';
import { anotaciones, cuando } from '../memoria.js';
import { nombreDe, frase } from './novedades.js';
import { avatar } from './persona.js';
import { afinadorSheet } from './afinador.js';

/** ctx: {setlist, index} cuando se abre desde un servicio (modo presentar). */
export function songView(app, id, ctx = {}) {
  const { store, root } = app;
  const song = store.song(id);
  if (!song) return esperando(app, 'Bajando la canción…') || h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Canción no encontrada.', h('button', { class: 'cn-btn', onclick: () => app.nav('/') }, 'Volver')));
  const item = ctx.setlist ? ctx.setlist.items[ctx.index] : null;
  let arr = resolveArr(song, item?.arrId);
  // Pasar de una canción a otra no deja huella: «Atrás» vuelve al servicio, no a cada canción.
  if (item) { const s = `/set/${ctx.setlist.id}`; app.desdeCulto = app.anterior === s || (!!app.desdeCulto && !!app.anterior?.startsWith(`${s}/play/`)); }
  const alCulto = () => (app.desdeCulto ? history.back() : app.nav(`/set/${ctx.setlist.id}`));
  const S = store.settings();
  // Un solo tono para todos: el del servicio. Abierta desde la biblioteca, el del próximo culto en que va.
  const prox = () => (item ? null : tonoDelProximo(store.setlists(), song.id));
  // El tono del equipo lo cambia quien dirige ese culto o un líder; sin culto, un líder. Los demás pueden probarlo.
  const puedeTono = () => { const l = item ? ctx.setlist : prox()?.l; return l ? puedeArmar(app, l) : app.manda(); };
  const deTodos = () => item?.key || prox()?.item.key || arr.key || song.key;
  const mismo = (a, b) => keyInfo(a)?.semi === keyInfo(b)?.semi;
  let key = deTodos();
  // Un culto que ya pasó es historia: probar otro tono ahí no la reescribe.
  const pasado = !!item && !!ctx.setlist.date && ctx.setlist.date < localISO();
  // La cejilla es de cada guitarrista: en un servicio se recuerda solo en este teléfono.
  let capo = (item && S.cejillas?.[item.id]) ?? item?.capo ?? arr.capo ?? 0;
  const setCapo = (n) => { capo = Math.min(11, Math.max(0, n)); if (item) store.setSetting('cejillas', { ...S.cejillas, [item.id]: capo }); draw(); };
  let antes = null, antesHasta = 0; // a qué volver con «Deshacer» aunque se toquen varios tonos seguidos
  /** Probar un tono es solo de este teléfono, hasta «Guardar para todos». Quien dirige en vivo lo cambia al tiro: los demás lo siguen. */
  let probando = false;
  const setKey = (k) => {
    if (mismo(k, key)) { key = k; draw(); return; }
    key = k;
    probando = !follows() && !pasado && !mismo(k, deTodos());
    if (probando && inLive('dirige') && puedeTono()) { guardarParaTodos(); return; }
    draw();
  };
  const volverAlTono = () => { probando = false; key = deTodos(); draw(); };
  async function confirmarTono() {
    const a = formatKey(deTodos(), notation()), b = formatKey(key, notation());
    if (await app.confirm({ title: 'Cambiar el tono para todos', text: `El equipo pasa de ${a} a ${b}.`, ok: 'Cambiar' })) guardarParaTodos();
  }
  function guardarParaTodos() {
    if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién cambió el tono'); app.nav('/entrar'); return; }
    const k = key, desde = Date.now() < antesHasta ? antes : deTodos(), sabia = knowsKey(song);
    probando = false; antes = desde; antesHasta = Date.now() + 7000;
    guardarTono();
    const sinSenal = navigator.onLine === false;
    app.toast(sinSenal ? `Tono ${formatKey(k, notation())}: le llega a todos al volver la señal` : `Tono ${formatKey(k, notation())} para todos`, { texto: 'Deshacer', fn: () => { antesHasta = 0; probando = false; key = desde; guardarTono(); if (!sabia && !item && !prox()) { delete song.keyOk; store.saveSong(song); } draw(); } });
    draw();
  }
  if (app.metro.running && app.metro.song !== song.id) app.metro.stop(); // otro tempo: que no siga con el anterior
  const live = app.live;
  const inLive = (rol) => !!item && live.rol === rol && live.setId === ctx.setlist.id;
  const follows = () => inLive('sigue') && live.estado?.item === item.id;
  if (follows()) key = live.estado.key;
  let sec = follows() ? live.estado.sec : null; // sección marcada en vivo
  const notation = () => store.settings().notation;
  /** Posición de la canción anterior o siguiente que sí está en este teléfono; -1 si no hay. */
  const vecina = (d) => { const l = ctx.setlist?.items || []; for (let i = ctx.index + d; i >= 0 && i < l.length; i += d) if (store.song(l[i].songId)) return i; return -1; };

  const title = h('div', { class: 'cn-title' });
  const sub = h('div', { class: 'cn-sub' });
  const info = h('div', { class: 'cn-info' });
  const vistasHost = h('div', { class: 'cn-vistashost' });
  const chartHost = h('div', { class: 'cn-chart-host' });
  const keyChip = h('button', { class: 'cn-chip-btn', onclick: () => openKey(), 'aria-label': 'Elegir tono' });
  const capoChip = h('button', { class: 'cn-chip-btn', onclick: () => openKey(), 'aria-label': 'Cejilla' });
  const sigue = h('div', { class: 'cn-sigue' });
  const firma = h('button', { class: 'cn-firma', type: 'button', onclick: () => historiaSheet(app, song) });
  const tildes = h('button', { class: 'cn-avisotilde', type: 'button', onclick: () => tildesSheet(app, song, () => draw()) });
  const scroller = h('div', { class: 'cn-scroll' }, vistasHost, info, tildes, chartHost, firma, sigue, h('div', { class: 'cn-endpad' }));
  const scrollBtn = conNombre(h('button', { class: 'cn-iconbtn', 'aria-label': 'Avance automático de la letra', onclick: () => toggleScroll() }, icon('play')), 'Avance');
  const toolsBtn = h('button', { class: 'cn-iconbtn', 'aria-label': 'Metrónomo y pad', onclick: () => openTools() }, icon('metro')); conNombre(toolsBtn, 'Metrónomo');
  const view = h('div', { class: 'cn-view cn-songview' });

  // ---- El tono que se está probando, con lo único que se puede hacer con él
  const pruebaTxt = h('div', {});
  const pruebaBar = h('div', { class: 'cn-prueba', role: 'status', hidden: true }, pruebaTxt,
    h('div', { class: 'cn-row' }, h('button', { class: 'cn-btn sm', type: 'button', onclick: () => volverAlTono() }), h('button', { class: 'cn-btn sm primary', type: 'button', onclick: () => confirmarTono() }, 'Guardar para todos')));
  function drawPrueba() {
    probando &&= !follows() && !mismo(key, deTodos());
    pruebaBar.hidden = !probando; if (!probando) return;
    pruebaBar.querySelector('.cn-btn.primary').hidden = !puedeTono();
    pruebaTxt.replaceChildren(h('b', {}, `Probando en ${formatKey(key, notation())}`), h('small', {}, 'Solo lo ves tú'));
    pruebaBar.querySelector('.cn-btn').textContent = `Volver a ${formatKey(deTodos(), notation())}`;
  }

  // ---- Oír los acordes
  let oidor = null, sonando = null, partitura = [];
  const oirNombre = h('b', {});
  const oirParte = h('small', {});
  const oirPaso = h('button', { class: 'cn-btn sm', type: 'button', onclick: () => { oidor.medio = !oidor.medio; pintarPaso(); } });
  const oirBar = h('div', { class: 'cn-oir', role: 'group', 'aria-label': 'Escuchando los acordes', hidden: true },
    h('button', { class: 'cn-btn sm danger', type: 'button', onclick: () => callar() }, icon('pause', 16), 'Parar'),
    h('div', {}, oirNombre, oirParte), oirPaso);
  const pintarPaso = () => { oirPaso.textContent = oidor?.medio ? 'Medio compás' : '1 compás'; };
  /** Los acordes como suenan de verdad: sin cejilla y con las repeticiones completas. */
  const armarPartitura = () => { partitura = pasos(buildChart(song, arr, { key, capo: 0, notation: 'abc', repeats: 'full' })); };
  function marcarSonando(mover) {
    chartHost.querySelectorAll('.suena').forEach((e) => e.classList.remove('suena'));
    if (!sonando) return;
    let el = secEl(sonando.idx); if (!el) return;
    if (el.classList.contains('collapsed')) el = secEl(arr.order.findIndex((x) => x.s === arr.order[sonando.idx]?.s)) || el;
    const ch = [...el.querySelectorAll('.cn-ch')].filter((c) => c.textContent.trim())[sonando.n];
    const foco = ch || el;
    foco.classList.add('suena');
    oirNombre.textContent = formatKey(sonando.nombre, notation());
    oirParte.textContent = sonando.label;
    if (!mover) return;
    const a = foco.getBoundingClientRect(), b = scroller.getBoundingClientRect();
    if (a.top < b.top + 8 || a.bottom > b.bottom - 60) scroller.scrollBy({ top: a.top - b.top - b.height / 4, behavior: 'smooth' });
  }
  function callar() { oidor?.stop(); sonando = null; oirBar.hidden = true; marcarSonando(); }
  function oir(desdeParte) {
    armarPartitura();
    if (!partitura.length) { app.toast('Esta canción todavía no tiene acordes'); return; }
    toggleScroll(false); app.metro.stop(); app.pad.stop();
    oidor ||= new Oidor({
      lista: () => partitura,
      bpm: 72, tiempos: 4,
      alSonar: (p) => { sonando = p; marcarSonando(true); },
      alTerminar: () => callar(),
    });
    oidor.bpm = arr.bpm || song.bpm || 72;
    oidor.tiempos = parseInt(song.time, 10) || 4; if (oidor.tiempos === 6 || oidor.tiempos === 12) oidor.tiempos = 6;
    pintarPaso(); oirBar.hidden = false;
    const i = desdeParte == null ? 0 : partitura.findIndex((p) => p.idx >= desdeParte);
    oidor.start(Math.max(0, i));
  }
  const alOcultar = () => { if (document.hidden) callar(); };
  document.addEventListener('visibilitychange', alOcultar);

  const applyPrefs = () => {
    const s = store.settings();
    view.style.setProperty('--fs', s.fontSize + 'px');
    acomodar();
  };
  /** Auto: en pantallas anchas, dos columnas solo si así la canción cabe entera sin deslizar. */
  function acomodar() {
    const c = store.settings().columnas, poner = (si) => view.classList.toggle('cols2', si);
    if (c !== 'auto') { poner(c === 2); return; }
    poner(false);
    if (!view.isConnected || view.clientWidth < 900) return;
    const cabe = () => chartHost.getBoundingClientRect().bottom + scroller.scrollTop <= scroller.getBoundingClientRect().bottom;
    if (!cabe()) { poner(true); if (!cabe()) poner(false); }
  }

  /** Con acordes o solo letra: lo que se elija en «Vista»; sin elegir, quien solo canta ve la letra. */
  const soloVoz = () => soloCanta(store.yo()?.roles);
  const conAcordes = () => store.settings().showChords && !(soloVoz() && !store.settings().acordesElegidos);
  const verAcordes = (v) => { store.setSetting('acordesElegidos', true); store.setSetting('showChords', v); };

  function draw() {
    const s = store.settings();
    const chart = buildChart(song, arr, { key, capo, notation: s.notation, nashville: s.nashville, repeats: s.repeats });
    chartHost.innerHTML = '';
    if (!conAcordes() && soloVoz() && !s.acordesElegidos) chartHost.append(h('p', { class: 'cn-muted cn-sololetra' }, 'Solo la letra, porque cantas. ', h('button', { class: 'cn-btn sm', type: 'button', onclick: () => { verAcordes(true); draw(); } }, 'Ver acordes')));
    chartHost.append(renderChart(chart, { showChords: conAcordes(), showNotes: s.showNotes }));
    capoChip.hidden = soloVoz() && !conAcordes();
    title.textContent = song.title || 'Sin título';
    const meta = [song.artist, song.time].filter(Boolean).join(' · ');
    sub.textContent = meta;
    keyChip.textContent = knowsKey(song) || item?.key || !mismo(key, deTodos()) ? 'Tono ' + formatKey(key, s.notation) : 'Elegir tono';
    capoChip.textContent = capo ? `Cejilla ${capo}` : 'Cejilla';
    capoChip.classList.toggle('on', !!capo);
    info.innerHTML = '';
    const mios = store.yo()?.roles, deMi = (p) => (esDeMiRol(p.instrument, mios) ? 0 : 1);
    const bits = [];
    // Con partitura: se elige arriba de la canción entre la letra y cada partitura (la de mi instrumento, primero).
    const partituras = [...store.scoresOf(song.id)].sort((a, b) => deMi(a) - deMi(b));
    const vistas = partituras.length ? h('div', { class: 'cn-vistas', role: 'group', 'aria-label': 'Ver letra o partitura' }, h('button', { class: 'cn-pill on', 'aria-pressed': 'true' }, 'Letra'),
      partituras.map((p) => h('button', { class: 'cn-pill cn-scoretag', onclick: () => app.nav(`/score/${p.id}`) }, icon('book', 15), `Partitura de ${p.instrument.toLowerCase()}`))) : null;
    // Al presentar solo queda lo que sirve para tocar; lo demás sigue en ••• y en la canción.
    if (song.arrangements.length > 1 || (arr.name && !ctx.setlist)) bits.push(h('button', { class: 'cn-tag', onclick: () => openVersions() }, icon('list', 14), arr.name || 'Versión'));
    const p = prox();
    if (p) bits.push(h('button', { class: 'cn-tag', onclick: () => app.nav(`/set/${p.l.id}`) }, icon('cal', 14), `Tono del ${fmtDate(p.l.date).split(',')[0].toLowerCase()} · ${p.l.name || 'próximo culto'}`));
    if (capo) bits.push(h('span', { class: 'cn-tag' }, `Formas en ${formatKey(chart.shapesKey, s.notation)}`));
    const canta = item?.lead && store.person(item.lead);
    if (canta) bits.push(h('span', { class: 'cn-tag cn-cantatag' }, icon('mic', 14), canta.id === store.settings().yo ? 'Cantas tú' : `Canta ${corto(canta, store.people())}`));
    else if (arr.lead) bits.push(h('span', { class: 'cn-tag' }, icon('mic', 14), arr.lead));
    const bpm = arr.bpm || song.bpm;
    if (bpm) bits.push(h('button', { class: 'cn-tag cn-pulso' + ((mios || []).some((r) => /bater|percu/i.test(r)) ? ' grande' : ''), 'aria-label': `Velocidad ${bpm}${song.time ? `, compás ${song.time}` : ''}. Abrir metrónomo`, onclick: () => openTools() }, `♩ ${bpm}`, song.time ? h('small', {}, song.time) : null));
    if (/^https?:\/\//i.test(song.link || '') && !idYouTube(song.link)) bits.push(h('a', { class: 'cn-tag', href: song.link, target: '_blank', rel: 'noopener' }, icon('play', 14), 'Escuchar'));
    if (!ctx.setlist && tieneAcordes(song)) bits.push(h('button', { class: 'cn-tag', onclick: () => oir() }, icon('play', 14), 'Oír acordes'));
    const nv = videosDe(song).length + audiosDe(song).length;
    if (nv || !ctx.setlist) bits.push(h('button', { class: 'cn-tag', onclick: () => videosSheet(app, song) }, icon('play', 14), nv ? `Para ensayar · ${nv}` : 'Video o audio'));
    // La memoria de la canción a la vista: hace cuánto se cantó y en qué tono la canta cada voz.
    if (!ctx.setlist) {
      const veces = vecesCantada(store.setlists(), song.id);
      if (veces.length) {
        const voces = tonosPorVoz(store.setlists(), song.id).filter((v) => store.person(v.pid)).slice(0, 2).map((v) => `${corto(store.person(v.pid), store.people())} en ${formatKey(v.key, s.notation)}`);
        bits.push(h('button', { class: 'cn-tag cn-memoria', onclick: () => historiaSheet(app, song) }, icon('cal', 14), [`Cantada ${haceCuanto(veces[0].l.date)}`, ...voces].join(' · ')));
      }
    }
    vistasHost.replaceChildren(...(vistas ? [vistas] : []));
    info.append(...bits);
    if (!tieneAcordes(song) && song.sections.length) info.append(h('div', { class: 'cn-notebox cn-sinacordes cn-row between wrap' }, h('p', {}, 'Todavía no tiene acordes.'),
      h('button', { class: 'cn-btn sm', onclick: () => app.nav(`/song/${id}/edit/acordes`) }, icon('edit', 16), 'Poner acordes')));
    const note = [item?.note, arr.notes, song.notes].filter(Boolean);
    if (s.showNotes && note.length) info.append(h('div', { class: 'cn-notebox' }, note.map((n) => h('p', {}, n))));
    const mia = s.misNotas?.[id];
    if (mia) info.append(h('button', { class: 'cn-notebox cn-minota', 'aria-label': 'Editar mi nota', onclick: () => openNota() }, h('small', {}, 'Mi nota · solo en este teléfono'), h('p', {}, mia)));
    if (app.pad.on) app.pad.start(key);
    posLabel();
    if (oidor?.running) { armarPartitura(); marcarSonando(); }
    drawMap(chart); drawFirma(); drawTildes(); drawSigue(); drawPrueba(); acomodar();
    if (inLive('dirige') && (live.estado?.item !== item.id || live.estado.key !== key)) live.publicar({ item: item.id, key, sec });
  }

  // ---- Mapa de la canción: tocar una parte salta a ella; si dirijo en vivo, lleva a todos
  const map = h('div', { class: 'cn-map', role: 'navigation', 'aria-label': 'Partes de la canción' });
  const secEl = (i) => chartHost.querySelector(`.cn-sec[data-idx="${i}"]`);
  function drawMap(chart) {
    map.innerHTML = '';
    map.hidden = chart.sections.length < 2;
    chart.sections.forEach((s) => map.append(h('button', { class: 'cn-mapbtn', 'data-idx': s.idx, onclick: () => { if (inLive('dirige')) live.publicar({ sec: s.idx }); if (inLive('dirige')) sec = s.idx; markSec(); goSec(s.idx); if (oidor?.running) oir(s.idx); } }, s.label)));
    markSec();
  }
  function markSec() {
    const on = inLive('dirige') || inLive('sigue') ? sec : null;
    view.querySelectorAll('.cn-mapbtn, .cn-sec').forEach((e) => e.classList.toggle('now', on != null && +e.dataset.idx === on));
    const b = on == null ? null : map.querySelector('.now');
    if (b) map.scrollTo({ left: b.offsetLeft - map.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
  }
  function goSec(i) {
    let el = secEl(i); if (!el) return;
    // Una repetición muestra solo el título: se va a donde está la letra completa.
    if (el.classList.contains('collapsed')) { const o = arr.order[i]?.s; const first = arr.order.findIndex((x) => x.s === o); el = secEl(first) || el; }
    toggleScroll(false);
    scroller.scrollTo({ top: el.offsetTop - scroller.offsetTop - 8, behavior: 'smooth' });
  }

  // ---- Dónde se guarda el tono del equipo: en el servicio, en el próximo culto que la lleva o en la canción.
  function guardarTono() {
    const p = prox(), it = item || p?.item, l = item ? ctx.setlist : p?.l;
    if (it) {
      it.key = key; it.keyAt = Date.now();
      if (item && arr.id !== resolveArr(song, item.arrId).id) item.arrId = arr.id;
      store.anotar(l, `tono:${it.id}`, `puso «${song.title || 'Sin título'}» en ${formatKey(key, notation())}`); store.saveSetlist(l);
    } else {
      if (!tieneAcordes(song)) setSongKey(song, key);
      arr.key = key; song.keyOk = true; store.anotar(song, 'tono', `cambió el tono a ${formatKey(key, notation())}`); store.saveSong(song);
    }
    app.sync?.schedule(0);
  }

  /** Al terminar la canción: cuál viene y en qué tono, para prepararse. */
  /** Al presentar no se muestra: en el culto no se corrige. */
  function drawTildes() {
    const s = ctx.setlist ? [] : sugerencias(song), n = s.reduce((a, x) => a + 1, 0);
    tildes.hidden = !n;
    if (n) tildes.replaceChildren(h('span', {}, n === 1 ? `¿Falta una tilde? «${s[0].a}»` : `${n} tildes por revisar`), h('b', {}, 'Revisar'));
  }

  /** Quién tocó por última vez la canción: lo ve todo el equipo. */
  function drawFirma() {
    const e = anotaciones(song).filter((x) => store.person(x.p)).pop();
    firma.hidden = !e;
    if (e) firma.replaceChildren(avatar(store.person(e.p), 'mini'), h('span', {}, `${nombreDe(store, e.p)} ${frase(store, { ...e, tipo: 'song' })[1]} · ${cuando(e.a)}`));
  }

  function drawSigue() {
    sigue.innerHTML = '';
    const it = ctx.setlist?.items[vecina(1)], s = it && store.song(it.songId);
    if (!s) return;
    const a = resolveArr(s, it.arrId), sabe = it.key || knowsKey(s);
    sigue.append(h('button', { class: 'cn-rowbtn', onclick: () => go(1) }, h('div', {}, h('small', {}, 'Sigue'), h('b', {}, s.title || 'Sin título'), it.note ? h('small', { class: 'cn-wraptext' }, it.note) : null),
      sabe ? h('span', { class: 'cn-keybadge' }, formatKey(it.key || a.key || s.key, notation())) : null, icon('chevR', 18)));
  }

  // ---- Barra superior
  const back = iconBtn('back', 'Volver', () => (ctx.setlist ? alCulto() : history.length > 1 ? history.back() : app.nav('/')));
  const pos = h('span', { class: 'cn-pos' });
  const posLabel = () => { pos.textContent = ctx.setlist ? `${ctx.index + 1} / ${ctx.setlist.items.length}` : ''; };
  const top = h('header', { class: 'cn-top' }, back, h('div', { class: 'cn-titlewrap' }, title, sub), pos,
    ctx.setlist ? null : iconBtn('edit', 'Editar', () => app.nav(`/song/${id}/edit`)), iconBtn('more', 'Más opciones', () => openMore()));

  // ---- Barra inferior
  const step = (d) => setKey(transposeKey(key, d));
  const fs = (d) => { store.setSetting('fontSize', Math.min(44, Math.max(13, store.settings().fontSize + d))); applyPrefs(); };
  const bar = h('footer', { class: 'cn-bar' },
    iconBtn('minus', 'Bajar un semitono', () => step(-1)), keyChip, iconBtn('plus', 'Subir un semitono', () => step(1)), capoChip,
    scrollBtn, toolsBtn, conNombre(iconBtn('sliders', 'Vista', () => openView()), 'Vista'));

  // ---- Scroll automático
  let raf = 0, scrolling = false, pos0 = 0, last = 0;
  /** Con la duración anotada, la letra llega al final junto con la canción; si no, la velocidad de este teléfono. */
  const velocidad = () => (song.dur > 0 ? Math.max(2, (scroller.scrollHeight - scroller.clientHeight) / song.dur) : store.settings().scrollSpeed);
  function toggleScroll(force) {
    scrolling = force ?? !scrolling;
    scrollBtn.firstElementChild.replaceWith(icon(scrolling ? 'pause' : 'play'));
    scrollBtn.classList.toggle('on', scrolling);
    cancelAnimationFrame(raf);
    if (!scrolling) return;
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) scroller.scrollTop = 0; // ya estaba al final: parte de nuevo
    pos0 = scroller.scrollTop; last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.25, (t - last) / 1000); last = t; // al volver de otra app no salta lo que estuvo fuera
      pos0 += velocidad() * dt; scroller.scrollTop = pos0;
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) { toggleScroll(false); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  scroller.addEventListener('touchstart', () => { if (scrolling) toggleScroll(false); }, { passive: true });

  // ---- Hojas
  /** «Lo puso Ana · ayer»: el último cambio de tono del servicio o de la canción. */
  function quienPuso() {
    const p = prox(), it = item || p?.item, l = item ? ctx.setlist : p?.l;
    const e = anotaciones(it ? l : song).filter((x) => x.k === (it ? `tono:${it.id}` : 'tono') && store.person(x.p)).pop();
    return e ? `Último cambio de tono: ${nombreDe(store, e.p)}, ${cuando(e.a)}.` : '';
  }

  function openKey() {
    const minor = keyInfo(song.key)?.minor;
    const list = minor ? KEYS_MINOR : KEYS_MAJOR;
    const body = h('div', { class: 'cn-stack' });
    const render = () => {
      body.innerHTML = '';
      const s = store.settings();
      const cur = keyInfo(key);
      const grid = h('div', { class: 'cn-keygrid' }, list.map((k) => h('button', { class: 'cn-key' + (keyInfo(k).semi === cur.semi ? ' on' : ''), onclick: () => { setKey(k); render(); } }, formatKey(k, s.notation))));
      const capoRow = h('div', { class: 'cn-row between' }, h('div', {}, h('b', {}, 'Cejilla'), h('small', { class: 'cn-muted', style: 'display:block' }, 'Solo para guitarra')),
        h('div', { class: 'cn-stepper' }, iconBtn('minus', 'Menos', () => { setCapo(capo - 1); render(); }), h('span', {}, capo || 'Sin'), iconBtn('plus', 'Más', () => { setCapo(capo + 1); render(); })));
      const shapes = transposeKey(key, -capo);
      const sc = diatonic(key, s.notation);
      const scale = h('div', { class: 'cn-scale' }, sc.map((d) => h('div', { class: 'cn-deg' }, h('small', {}, d.deg), h('b', {}, d.chord))));
      body.append(...[
        h('p', { class: 'cn-muted' }, `${knowsKey(song) ? `Original en ${formatKey(song.key, s.notation)}. ` : ''}Tocas en ${formatKey(key, s.notation)}${capo ? ` con cejilla ${capo} (formas en ${formatKey(shapes, s.notation)})` : ''}.`),
        grid, capoRow,
        h('div', {}, h('b', {}, `Escala de ${formatKey(key, s.notation)}`), h('p', { class: 'cn-muted' }, scaleNotes(key, s.notation).join(' · ')), scale),
        quienPuso() ? h('p', { class: 'cn-muted' }, quienPuso()) : null,
        h('p', { class: 'cn-muted' }, follows() ? 'Estás siguiendo a quien dirige: este cambio es solo para ti.' : pasado ? 'Ese culto ya pasó: el cambio es solo para mirarlo aquí.' : 'Prueba el que quieras: solo cambia en tu teléfono, hasta que lo guardes para todos. La cejilla es solo tuya.'),
        probando ? h('div', { class: 'cn-row cn-mitades cn-pie' }, h('button', { class: 'cn-btn', onclick: () => { volverAlTono(); render(); } }, `Volver a ${formatKey(deTodos(), s.notation)}`), puedeTono() ? h('button', { class: 'cn-btn primary', onclick: () => { hoja.close(); confirmarTono(); } }, 'Guardar para todos') : null) : null].filter(Boolean));
    };
    render();
    const hoja = sheet(root, { title: 'Tono y escala', content: body });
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
        toggle('Mostrar acordes', conAcordes(), (v) => { verAcordes(v); draw(); }),
        toggle('Grados (números) en vez de acordes', s().nashville, (v) => set('nashville', v)),
        toggle('Notas de la versión', s().showNotes, (v) => set('showNotes', v)),
        h('div', {}, h('b', {}, 'Repeticiones'), segmented([['label', 'Solo título'], ['full', 'Completas']], s().repeats, (v) => set('repeats', v))),
        h('div', {}, h('b', {}, 'Columnas'), segmented([['auto', 'Auto'], [1, '1'], [2, '2']], s().columnas, (v) => set('columnas', v))),
        h('div', {}, h('b', {}, 'Tema'), segmented([['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']], s().theme, (v) => { store.setSetting('theme', v); app.applyTheme(); }))),
    });
  }

  function openVersions() {
    const s = sheet(root, { title: 'Versiones', content: h('div', { class: 'cn-list' }, song.arrangements.map((a) => h('button', { class: 'cn-rowbtn' + (a.id === arr.id ? ' on' : ''), onclick: () => { arr = a; if (!item) capo = a.capo || 0; key = compartido = deTodos(); draw(); s.close(); } },
      h('div', {}, h('b', {}, a.name), h('small', {}, [formatKey(a.key || song.key, notation()), a.lead].filter(Boolean).join(' · '))), a.id === arr.id ? icon('check') : null))) });
  }

  function openTools() {
    const m = app.metro, pad = app.pad, tap = new TapTempo();
    if (m.song !== song.id) {
      m.song = song.id; m.setBpm(arr.bpm || song.bpm || m.bpm);
      m.beats = parseInt(song.time, 10) || 4; if (m.beats === 12) m.beats = 6;
    }
    const body = h('div', { class: 'cn-stack' });
    const dots = h('div', { class: 'cn-dots' });
    const render = () => {
      body.innerHTML = '';
      dots.innerHTML = ''; for (let i = 0; i < m.beats; i++) dots.append(h('i', { class: 'cn-dot' }));
      m.onBeat = (i) => { dots.childNodes.forEach((d, j) => d.classList.toggle('on', j === i)); };
      body.append(
        h('div', { class: 'cn-card cn-metro' }, dots,
          h('div', { class: 'cn-metro-bpm' }, iconBtn('minus', 'Menos', () => { m.setBpm(m.bpm - 1); render(); }), h('div', {}, h('b', {}, m.bpm), h('small', {}, 'pulsos por minuto')), iconBtn('plus', 'Más', () => { m.setBpm(m.bpm + 1); render(); })),
          h('div', { class: 'cn-metro-tiempos' }, h('span', {}, 'Tiempos'), segmented([[2, '2'], [3, '3'], [4, '4'], [6, '6']], m.beats, (v) => { m.beats = v; render(); })),
          h('div', { class: 'cn-row cn-mitades' }, h('button', { class: 'cn-btn', onclick: () => { const t = tap.tap(); if (t) { m.setBpm(t); render(); } } }, 'Tap tempo'),
            h('button', { class: 'cn-btn ' + (m.running ? 'danger' : 'primary'), onclick: () => { m.running ? m.stop() : m.start(); render(); } }, icon(m.running ? 'pause' : 'play', 16), m.running ? 'Detener' : 'Iniciar')),
          m.bpm !== (arr.bpm || song.bpm) ? h('button', { class: 'cn-btn', onclick: () => { arr.bpm = m.bpm; if (!song.bpm) { song.bpm = m.bpm; marcarDato(song, 'bpm'); } store.saveSong(song); app.toast('Tempo guardado'); render(); } }, `Guardar ♩ ${m.bpm} en la canción`) : null),
        h('div', { class: 'cn-card' }, h('h3', {}, 'Pad de fondo'), h('p', { class: 'cn-muted' }, `Suena en el tono ${formatKey(key, notation())} y cambia solo con un cruce suave cuando cambias de tono o de canción.`),
          h('div', { class: 'cn-row between' }, h('button', { class: 'cn-btn ' + (pad.on ? 'danger' : ''), onclick: () => { pad.on ? pad.stop() : pad.start(key); render(); } }, pad.on ? 'Apagar pad' : 'Encender pad'),
            h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: pad.volume, 'aria-label': 'Volumen del pad', oninput: (e) => pad.setVolume(+e.target.value) }))),
        h('div', { class: 'cn-card' }, h('h3', {}, 'Avance automático de la letra'),
          h('div', { class: 'cn-row between' }, h('span', {}, 'Duración de la canción'), h('input', { class: 'cn-dur', type: 'text', inputmode: 'numeric', placeholder: '4:30', 'aria-label': 'Duración, minutos y segundos', value: durTexto(song.dur),
            onchange: (e) => { const d = leerDur(e.target.value); if (d == null) { app.toast('Escríbela así: 4:30'); return; } if (d) song.dur = d; else delete song.dur; marcarDato(song, 'dur'); store.saveSong(song); app.toast(d ? 'Duración guardada para todos' : 'Duración quitada'); render(); } })),
          h('p', { class: 'cn-muted' }, song.dur ? 'La letra avanza sola y llega al final junto con la canción.' : 'Si la anotas, la letra avanza justo a ese ritmo. Sin duración usa esta velocidad:'),
          song.dur ? null : h('input', { type: 'range', min: 8, max: 90, step: 1, value: store.settings().scrollSpeed, 'aria-label': 'Velocidad de scroll', oninput: (e) => store.setSetting('scrollSpeed', +e.target.value) })),
        h('button', { class: 'cn-rowbtn', onclick: () => { hoja.close(); afinadorSheet(app); } }, icon('diapason'), h('div', {}, h('b', {}, 'Afinador')), icon('chevR', 18)));
    };
    render();
    const hoja = sheet(root, { title: 'Metrónomo', content: body, onClose: () => { if (!m.running) m.onBeat = null; } });
  }

  /** Apunte de cada músico («aquí entro yo»): no se comparte. */
  function openNota() {
    const t = h('textarea', { rows: 5, maxlength: 1000, value: store.settings().misNotas?.[id] || '', placeholder: 'Ej. Entro en el segundo verso. En el puente, solo bajo y voz.' });
    const guardar = () => { const m = { ...store.settings().misNotas }; if (t.value.trim()) m[id] = t.value.trim(); else delete m[id]; store.setSetting('misNotas', m); };
    sheet(root, { title: 'Mi nota', onClose: () => { guardar(); draw(); }, content: h('div', { class: 'cn-stack' }, field('Solo la ves tú, en este teléfono', t)) });
    t.addEventListener('input', guardar);
  }

  function openMore() {
    const s = sheet(root, {
      title: song.title,
      content: h('div', { class: 'cn-list' },
        menu('edit', 'Editar canción', () => app.nav(`/song/${id}/edit`)),
        tieneAcordes(song) ? menu('play', 'Oír los acordes', () => oir()) : null,
        menu('nota', 'Mi nota para esta canción', () => openNota()),
        menu('book', 'Agregar partitura', () => addScoreSheet(app, { songId: song.id })),
        menu('cal', 'Añadir a un servicio', () => addToSetlistSheet(app, song.id)),
        menu('list', 'Historia: cuándo y en qué tono', () => historiaSheet(app, song)),
        menu('texto', tieneAcordes(song) ? 'Copiar con acordes (texto)' : 'Copiar la letra', async () => { const c = buildChart(song, arr, { key, capo, notation: notation(), repeats: 'full' }); await copiar(app, `*${song.title || 'Sin título'}*\n${[song.artist, detalle()].filter(Boolean).join(' · ')}`.trim() + `\n\n${toPlainChart(c)}`, 'Copiada'); }),
        menu('print', 'Imprimir o guardar PDF', () => imprimir()),
        menu('download', 'Descargar para otras apps (ChordPro)', () => download(`${song.title || 'cancion'}.cho`, exportChordPro(song, arr))),
        menu('share', 'Compartir enlace', async () => { const code = await encodeShare(store.exportSong(song.id)); const url = direccion() + '#/import/' + code; await compartir(app, { title: song.title, url }, 'Enlace copiado'); }),
        menu('copy', 'Duplicar', () => { const c = store.duplicateSong(song.id); app.nav(`/song/${c.id}`); }),
        !app.manda() ? null : menu('trash', 'Eliminar', async () => { if (await app.confirm({ title: 'Eliminar canción', text: `Se eliminará «${song.title || 'Sin título'}» de la app y de los servicios.`, ok: 'Eliminar', danger: true })) borrar(app, 'song', song.id, song.title || 'Sin título', '/'); }, true)),
    });
    function menu(ic, label, fn, danger) { return h('button', { class: 'cn-rowbtn' + (danger ? ' danger' : ''), onclick: () => { s.close(); fn(); } }, icon(ic), h('span', {}, label)); }
  }

  /** «Tono G · Cejilla 2 · 72 bpm»: lo que se está viendo, para la hoja impresa y el texto copiado. */
  function detalle() {
    const con = tieneAcordes(song), bpm = arr.bpm || song.bpm;
    return [con && (knowsKey(song) || !mismo(key, deTodos())) && `Tono ${formatKey(key, notation())}`, capo && `Cejilla ${capo}`, con && bpm && `${bpm} bpm`].filter(Boolean).join(' · ');
  }
  function imprimir() {
    printSet(app, { sola: true, name: song.title || 'Sin título', items: [{ songId: song.id, arrId: arr.id, key, capo }],
      sub: [song.artist, detalle()].filter(Boolean).join(' · ') });
  }

  // ---- Modo presentar (en un servicio)
  let liveBtn = null;
  const nav = ctx.setlist ? h('div', { class: 'cn-playnav' },
    h('button', { class: 'cn-btn', disabled: vecina(-1) < 0, 'aria-label': 'Anterior', onclick: () => go(-1) }, icon('chevL', 18), h('span', { class: 'cn-wide' }, 'Anterior')),
    (liveBtn = h('button', { class: 'cn-btn', onclick: () => liveSheet(app, ctx.setlist, () => ({ item: item.id, key, sec: null })) })),
    h('button', { class: 'cn-btn primary', onclick: () => (vecina(1) < 0 ? alCulto() : go(1)) })) : null;
  // En la última canción no hay siguiente: el botón vuelve al servicio.
  const navState = () => {
    if (!nav) return;
    nav.firstChild.disabled = vecina(-1) < 0;
    nav.lastChild.replaceChildren(...(vecina(1) < 0 ? ['Listo'] : ['Siguiente', icon('chevR', 18)]));
  };
  navState();
  function go(d) {
    const i = vecina(d);
    if (i >= 0) app.reemplazar(`/set/${ctx.setlist.id}/play/${i}`);
  }

  const drawLive = () => {
    if (!liveBtn) return;
    const l = live.setId === ctx.setlist.id ? liveLabel(live) : { text: 'En vivo', on: false };
    liveBtn.innerHTML = ''; liveBtn.append(icon('live', 18), h('span', { class: 'cn-livetxt' }, l.text));
    liveBtn.classList.toggle('live', l.on); liveBtn.classList.toggle('warn', !!l.warn);
  };
  app.onCleanup(live.on((tipo) => {
    drawLive();
    if (tipo === 'rol' || tipo === 'relevo' || tipo === 'fin') { sec = null; markSec(); draw(); }
    if (tipo === 'rol' && inLive('dirige')) { if (probando) volverAlTono(); else draw(); }
    if (tipo !== 'estado' || !follows()) return;
    const e = live.estado;
    if (e.key !== key) { key = e.key; draw(); }
    if (e.sec !== sec) { sec = e.sec; markSec(); if (sec != null) goSec(sec); }
  }));
  chartHost.addEventListener('click', (e) => {
    const c = e.target.closest('.cn-ch');
    if (c?.textContent.trim() && !store.settings().nashville) chordSheet(app, c.textContent.trim());
  });

  view.append(...[top, nav, map, scroller, pruebaBar, oirBar, bar].filter(Boolean));
  drawLive();
  // Llegó un cambio de otro teléfono: los objetos son los mismos, pero el orden, la versión o el tono pueden ser otros.
  let compartido = deTodos();
  app.onCleanup(store.onRemote((claves) => {
    if (!store.song(id)) { app.toast('Alguien eliminó esta canción'); app.nav(ctx.setlist ? `/set/${ctx.setlist.id}` : '/'); return; }
    if (item) {
      const i = store.setlist(ctx.setlist.id)?.items.indexOf(item) ?? -1;
      if (i < 0) { app.toast('Quitaron esta canción del servicio'); app.nav(`/set/${ctx.setlist.id}`); return; }
      ctx.index = i; navState();
    }
    arr = resolveArr(song, item ? item.arrId : arr.id);
    const previo = compartido; compartido = deTodos();
    if (mismo(previo, compartido) || follows()) return;
    antesHasta = 0; if (!probando) key = compartido; draw();
    app.toast(`Nuevo tono del equipo: ${formatKey(compartido, notation())}`);
  }));
  app.onCleanup(store.on(() => { compartido = deTodos(); draw(); }));
  descargarTodas(store.scoresOf(song.id), app.cloud);
  applyPrefs(); draw();
  if (globalThis.ResizeObserver) { const ro = new ResizeObserver(() => acomodar()); ro.observe(scroller); app.onCleanup(() => ro.disconnect()); } // al abrir y al girar
  if (sec != null) requestAnimationFrame(() => goSec(sec));

  // Teclado y pedal bluetooth (flechas / PageUp / PageDown / espacio)
  const pagina = (d) => { const y = d * scroller.clientHeight * 0.85; if (scrolling) { pos0 = Math.max(0, scroller.scrollTop + y); scroller.scrollTop = pos0; } else scroller.scrollBy({ top: y, behavior: 'smooth' }); };
  const onKey = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (root.querySelector('.cn-sheet') || (e.key === ' ' && e.target.closest?.('button, a'))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key === 'ArrowDown' ? 'PageDown' : e.key === 'ArrowUp' ? 'PageUp' : e.key; // muchos pedales mandan flechas
    if (ctx.setlist && (e.key === 'ArrowRight')) { e.preventDefault(); go(1); }
    else if (ctx.setlist && (e.key === 'ArrowLeft')) { e.preventDefault(); go(-1); }
    else if (ctx.setlist && k === 'PageDown' && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) { e.preventDefault(); if (!e.repeat) go(1); } // pedal: al final, pasa a la siguiente
    else if (ctx.setlist && k === 'PageUp' && scroller.scrollTop <= 4) { e.preventDefault(); if (!e.repeat) go(-1); }
    else if (k === 'PageDown') { e.preventDefault(); pagina(1); }
    else if (k === 'PageUp') { e.preventDefault(); pagina(-1); }
    else if (e.key === ' ') { e.preventDefault(); toggleScroll(); }
  };
  document.addEventListener('keydown', onKey);
  let sx = 0, sy = 0, vale = false;
  if (ctx.setlist) {
    scroller.addEventListener('touchstart', (e) => {
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      vale = e.touches.length === 1 && sx > 24 && sx < innerWidth - 24; // ni zoom con dos dedos ni el gesto de volver del teléfono
    }, { passive: true });
    scroller.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (vale && Math.abs(dx) > 90 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  despierta(app);
  app.onCleanup(() => { document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', alOcultar); callar(); cancelAnimationFrame(raf); });
  return view;
}
