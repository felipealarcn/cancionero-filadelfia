// Formato de letra con acordes: [G]texto. Lectura, conversión desde texto plano y exportación.
import { parseChord, renderChord, chordSemi, keyInfo, semisBetween, transposeKey, transposeChordText, KEYS_MAJOR, KEYS_MINOR } from './chords.js';

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

export function sectionKind(name = '') {
  const n = name.toLowerCase();
  if (/intro/.test(n)) return 'intro';
  if (/pre[\s-]?(coro|chorus)/.test(n)) return 'pre';
  if (/coro|estribillo|chorus|refr[aá]n/.test(n)) return 'chorus';
  if (/puente|bridge/.test(n)) return 'bridge';
  if (/verso|estrofa|verse/.test(n)) return 'verse';
  if (/instrumental|interludio|solo|turnaround|interlude/.test(n)) return 'inst';
  if (/final|outro|cierre|coda|tag/.test(n)) return 'outro';
  return 'other';
}

/** Convierte el texto de una sección en líneas con segmentos {chord, text}. */
export function parseLines(text = '') {
  return String(text).replace(/\r/g, '').split('\n').map((raw) => {
    const cm = /^\s*\{(?:c|comment):\s*(.*?)\}\s*$/i.exec(raw);
    if (cm) return { t: 'note', text: cm[1] };
    if (/^\s*>/.test(raw)) return { t: 'note', text: raw.replace(/^\s*>\s?/, '') };
    if (!raw.trim()) return { t: 'blank' };
    const segs = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0, pending = null, m;
    while ((m = re.exec(raw))) {
      const txt = raw.slice(last, m.index);
      if (txt !== '' || pending !== null) segs.push({ chord: pending, text: txt });
      pending = m[1];
      last = m.index + m[0].length;
    }
    const tail = raw.slice(last);
    if (tail !== '' || pending !== null) segs.push({ chord: pending, text: tail });
    const onlyChords = segs.every((s) => !s.text.trim());
    return { t: onlyChords && segs.some((s) => s.chord !== null) ? 'chords' : 'lyric', segs };
  });
}

/** Quita los acordes: solo la letra. */
export function lyricsOnly(text = '') {
  return parseLines(text)
    .filter((l) => l.t !== 'note')
    .map((l) => (l.t === 'blank' ? '' : l.t === 'chords' ? null : l.segs.map((s) => s.text).join('')))
    .filter((x) => x !== null)
    .join('\n');
}

/**
 * El tono más probable según todos los acordes: en cuál calzan más, con peso para el primero y el último.
 * Con menos de tres acordes distintos no hay de dónde deducir: manda el primero.
 */
export function adivinarTono(text = '') {
  const l = [...text.matchAll(/\[([^\]]+)\]/g)].map((m) => parseChord(m[1])).filter(Boolean)
    .map((c) => ({ s: chordSemi(c), menor: /^(?:m(?!aj)|min|-)/.test(c.suffix), nombre: renderChord({ ...c, suffix: '', bass: null }, { notation: 'abc' }) }));
  if (!l.length) return '';
  const uno = l[0], fin = l[l.length - 1], directo = transposeKey(uno.nombre + (uno.menor ? 'm' : ''), 0);
  if (new Set(l.map((c) => `${c.s}${c.menor}`)).size < 3) return directo;
  // Grados de una escala mayor, en semitonos: I IV V mayores, ii iii vi menores.
  const calza = (c, t) => { const d = (c.s - t + 12) % 12; return c.menor ? [2, 4, 9].includes(d) : [0, 5, 7].includes(d) ? true : d === 4 ? 0.5 : false; };
  const es = (c, t) => (!c.menor && c.s === t ? 1 : c.menor && c.s === (t + 9) % 12 ? 0.6 : 0);
  let mejor = -1, tono = 0;
  for (let k = 0; k < 12; k++) {
    const t = (uno.s + k) % 12; // en un empate gana el del primer acorde
    const p = l.reduce((n, c) => n + Number(calza(c, t)), 0) + es(uno, t) + 1.5 * es(fin, t);
    if (p > mejor + 1e-9) { mejor = p; tono = t; }
  }
  const veces = (s, menor) => l.filter((c) => c.s === s && c.menor === menor).length, sexto = (tono + 9) % 12;
  const esMenor = uno.menor && uno.s === sexto && ((fin.menor && fin.s === sexto) || veces(sexto, true) > veces(tono, false));
  return esMenor ? KEYS_MINOR[sexto] : KEYS_MAJOR[tono];
}

// ---------- Convertir texto con acordes encima de la letra ----------
const HEADER = /^\s*[\[(]?\s*(intro(?:ducci[oó]n)?|verso|estrofa|pre[\s-]?coro|precoro|coro|estribillo|puente|final|outro|instrumental|interludio|solo|coda|verse|pre[\s-]?chorus|chorus|bridge|tag|refr[aá]n|cierre)\s*((?!\d+\s*(?:x\b|veces))\d+[a-z]?|[a-d])?\s*[\])]?\s*:?\s*(?:[\[(]?\s*(?:x\s*(\d+)|(\d+)\s*(?:x|veces))\s*[\])]?)?\s*[\])]?\s*:?\s*$/i;
const PARTE_N = /^\s*\[?\s*(?:primera|segunda|tercera|cuarta|quinta)\s+(?:parte|estrofa)\s*\]?\s*:?\s*$/i;
const EN_ESPANOL = { verse: 'Verso', chorus: 'Coro', bridge: 'Puente', 'pre-chorus': 'Pre-coro', 'pre chorus': 'Pre-coro', prechorus: 'Pre-coro', outro: 'Final' };

// Lo que suele ir entre los acordes sin ser uno: N.C., x2, (x4), %, -
const RELLENO = /^(?:N\.?C\.?|\(?x\d+\)?|\(?\d+x\)?|%|-|–)$/i;
/** Barras de compás y golpes («| Sol / / / |») pasan a espacios: así cada acorde sigue en su lugar. */
const sinBarras = (line) => line.replace(/\|:|:\||\|/g, (x) => ' '.repeat(x.length)).replace(/(^|\s)\/(?=\s|$)/g, '$1 ');
/** «(Sol)» es Sol: el paréntesis solo dice que es opcional. */
const acorde = (t) => { if (RELLENO.test(t) || parseChord(t, true)) return t; const s = t.replace(/^\(|\)$/g, ''); return parseChord(s, true) ? s : ''; };

export function isChordLine(line) {
  const toks = sinBarras(line).split(/\s+/).filter(Boolean);
  return toks.every(acorde) && toks.some((t) => !RELLENO.test(t));
}

/** «[Primera Parte]», «[Riff]»: un título entre corchetes que no es de los conocidos ni un acorde. */
function tituloEntreCorchetes(line) {
  const t = /^\s*\[\s*([^\[\]]{3,30}?)\s*\]\s*:?\s*$/.exec(line)?.[1];
  return t && /^\p{L}[\p{L}\p{N} .ªº'-]*$/u.test(t) && !RELLENO.test(t) && !isChordLine(t) ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : null;
}
export function headerName(line) {
  const m = HEADER.exec(line);
  if (!m) return PARTE_N.test(line) ? line.replace(/[\[\]:]/g, '').trim().replace(/^(.)(.*)$/, (_, a, b) => a.toUpperCase() + b.toLowerCase()) : tituloEntreCorchetes(line);
  let base = m[1].replace(/\s+/g, ' ').toLowerCase();
  base = EN_ESPANOL[base] || base.charAt(0).toUpperCase() + base.slice(1);
  return m[2] ? `${base} ${m[2].toUpperCase()}` : base;
}
/** «Coro (x2)», «Puente 3x», «Final 2 veces» → «x2», «x3», «x2» */
const repeticion = (line) => { const m = HEADER.exec(line), n = m && Number(m[3] || m[4]); return n > 1 ? `x${n}` : ''; };

/** Un acorde que cae en la coma o el espacio entre dos palabras es de la palabra que viene. Un hueco más ancho es a propósito y se respeta. */
function aLaPalabra(p, lyric, tope) {
  if (!lyric[p] || !/[\s,.;:!?…»”)-]/.test(lyric[p])) return p;
  for (let q = p + 1; q <= p + 2 && q < tope && q < lyric.length; q++) if (/[\p{L}\p{N}¡¿«“(]/u.test(lyric[q])) return q;
  return p;
}

function mergeChordLyric(chordLine, lyric) {
  const pos = [];
  const re = /\S+/g;
  let m;
  const limpia = sinBarras(chordLine);
  // Con la barra pegada («|Sol») la palabra empieza bajo la barra, no bajo el acorde.
  while ((m = re.exec(limpia))) pos.push([m.index - (/[|(]/.test(chordLine[m.index - 1] || '') && /\S/.test(lyric[m.index - 1] || '') ? 1 : 0), acorde(m[0])]);
  for (let i = pos.length - 1; i >= 0; i--) pos[i][0] = aLaPalabra(pos[i][0], lyric, pos[i + 1]?.[0] ?? Infinity);
  let out = lyric;
  const maxIdx = pos.length ? pos[pos.length - 1][0] : 0;
  if (out.length < maxIdx) out = out.padEnd(maxIdx, ' ');
  for (let i = pos.length - 1; i >= 0; i--) out = out.slice(0, pos[i][0]) + `[${pos[i][1]}]` + out.slice(pos[i][0]);
  return out;
}

/**
 * Pega una canción completa (acordes sobre letra, o ya con [G]) y devuelve
 * {sections:[{id,name,text}], order:[{s,note}], key}. Reutiliza secciones repetidas.
 */
export function importPlainText(raw) {
  const lines = String(raw).replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
  const blocks = []; // {name|null, lines:[]}
  let cur = { name: null, lines: [] };
  const flush = () => { if (cur.name !== null || cur.lines.some((l) => l.trim())) blocks.push(cur); };
  const deAcordes = (l) => l !== undefined && l.trim() && isChordLine(l);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hn = headerName(line);
    if (hn) { flush(); cur = { name: hn, lines: [], note: repeticion(line) }; continue; }
    // «Intro: G D Em C» o «[Intro] G D Em C» en una sola línea
    const enLinea = /^\s*(\[[^\[\]]{3,30}\])\s*:?\s*(\S.*)$/.exec(line) || /^([^:]{2,25}):\s*(\S.*)$/.exec(line), nombre = enLinea && headerName(enLinea[1]);
    // «[Coro] Santo, santo»: el título y la letra en la misma línea.
    if (nombre && enLinea[1].startsWith('[') && !isChordLine(enLinea[2])) { flush(); cur = { name: nombre, lines: [enLinea[2]], note: repeticion(enLinea[1]) }; continue; }
    const hl = nombre && isChordLine(enLinea[2]) && nombre;
    if (hl) {
      flush(); cur = { name: hl, lines: [enLinea[2]], note: repeticion(enLinea[1]) };
      while (deAcordes(lines[i + 1]) && (!lines[i + 2]?.trim() || deAcordes(lines[i + 2]) || headerName(lines[i + 2]))) cur.lines.push(lines[++i]); // sigue en la línea de abajo
      flush(); cur = { name: null, lines: [] }; continue; }
    if (!line.trim() && cur.lines.some((l) => l.trim()) && cur.name === null) { flush(); cur = { name: null, lines: [] }; continue; }
    cur.lines.push(line);
  }
  flush();

  const sections = [];
  const order = [];
  let unnamed = 0;
  for (const b of blocks) {
    const out = [];
    for (let i = 0; i < b.lines.length; i++) {
      const l = b.lines[i];
      if (!l.trim()) { out.push(''); continue; }
      if (isChordLine(l)) {
        const next = b.lines[i + 1];
        if (next !== undefined && next.trim() && !isChordLine(next)) { out.push(mergeChordLyric(l, next)); i++; }
        else out.push(sinBarras(l).trim().split(/\s+/).map((t) => `[${acorde(t)}]`).join(' '));
      } else out.push(l.replace(/\s+$/, ''));
    }
    while (out.length && !out[out.length - 1].trim()) out.pop();
    while (out.length && !out[0].trim()) out.shift();
    const text = out.join('\n');
    const name = b.name ?? `Parte ${++unnamed}`;
    if (!text) { // encabezado vacío = repetir una sección ya vista
      const prev = [...sections].reverse().find((s) => s.name === name);
      if (prev) order.push({ s: prev.id, note: b.note || '' });
      continue;
    }
    const norm = text.replace(/\s+/g, ' ').trim();
    let sec = sections.find((s) => s.name === name && s.text.replace(/\s+/g, ' ').trim() === norm);
    if (!sec) { sec = { id: uid(), name, text }; sections.push(sec); }
    order.push({ s: sec.id, note: b.note || '' });
  }
  return { sections, order, key: adivinarTono(sections.map((s) => s.text).join('\n')) };
}

/** Líneas pegadas que parecen de acordes pero no se entendieron: quedarían como letra y no cambiarían de tono. */
export function lineasDudosas(raw, sections = []) {
  const parecen = String(raw).split(/\r?\n/).filter((l) => {
    if (!l.trim() || /\[[^\]]+\]/.test(l) || headerName(l) || isChordLine(l) || isChordLine(l.replace(/^[^:]{2,25}:\s/, ''))) return false;
    const toks = sinBarras(l).replace(/^[^:]{2,25}:\s/, '').split(/\s+/).filter(Boolean), n = toks.filter((t) => parseChord(t.replace(/^\(|\)$/g, ''), true)).length;
    return n >= 2 && n * 2 >= toks.length;
  }).map((l) => l.trim());
  // Lo que quedó entre corchetes, encima de la letra, sin ser un acorde.
  const raros = sections.flatMap((s) => [...s.text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])).filter((c) => !parseChord(c) && !RELLENO.test(c)).map((c) => `[${c}]`);
  return [...new Set([...parecen, ...raros])];
}

// ---------- ChordPro (.cho / .pro / .crd) ----------
export function importChordPro(raw) {
  const meta = {};
  const sections = [];
  const order = [];
  let cur = null;
  let paragraph = 0;
  let pendingName = null;
  const open = (name, note = '') => { cur = { id: uid(), name, note, lines: [] }; };
  // Un comentario justo antes de una parte con nombre es la nota de esa parte.
  const tomarNota = () => { const n = pendingName || ''; pendingName = null; return n; };
  const abrir = (name) => open(name, tomarNota());
  const close = () => {
    if (!cur) return;
    while (cur.lines.length && !cur.lines[cur.lines.length - 1].trim()) cur.lines.pop();
    if (cur.lines.length) {
      const text = cur.lines.join('\n'), igual = sections.find((s) => s.name === cur.name && s.text === text); // parte repetida
      if (!igual) sections.push({ id: cur.id, name: cur.name, text });
      order.push({ s: igual ? igual.id : cur.id, note: cur.note });
    }
    cur = null;
  };
  const labelOf = (arg, fallback) => (arg && arg.trim().replace(/^label\s*=\s*["'](.*)["']$/i, '$1')) || fallback;
  let inBlock = false;
  for (const line of String(raw).replace(/\r/g, '').split('\n')) {
    const d = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(line);
    if (d) {
      const k = d[1].toLowerCase(), v = d[2] || '';
      if (['title', 't'].includes(k)) meta.title = v;
      else if (['subtitle', 'st', 'artist', 'author'].includes(k)) meta.artist = v;
      else if (k === 'key') meta.key = v;
      else if (k === 'tempo') meta.bpm = parseInt(v, 10) || undefined;
      else if (k === 'time') meta.time = v;
      else if (k === 'capo') meta.capo = parseInt(v, 10) || 0;
      else if (['start_of_verse', 'sov'].includes(k)) { close(); abrir(labelOf(v, 'Verso')); inBlock = true; }
      else if (['start_of_chorus', 'soc'].includes(k)) { close(); abrir(labelOf(v, 'Coro')); inBlock = true; }
      else if (['start_of_bridge', 'sob'].includes(k)) { close(); abrir(labelOf(v, 'Puente')); inBlock = true; }
      else if (['start_of_part', 'start_of_intro', 'start_of_outro'].includes(k)) { close(); abrir(labelOf(v, k.replace('start_of_', ''))); inBlock = true; }
      else if (['end_of_verse', 'eov', 'end_of_chorus', 'eoc', 'end_of_bridge', 'eob', 'end_of_part', 'end_of_intro', 'end_of_outro'].includes(k)) { close(); inBlock = false; }
      else if (k === 'chorus') {
        close();
        const prev = [...sections].reverse().find((s) => sectionKind(s.name) === 'chorus');
        const note = tomarNota();
        if (prev) order.push({ s: prev.id, note });
      } else if (['comment', 'c', 'comment_italic', 'ci'].includes(k)) {
        if (!inBlock) { close(); pendingName = v; } else cur.lines.push(`{c: ${v}}`);
      }
      continue;
    }
    if (/^\s*#/.test(line)) continue;
    if (!line.trim()) { if (!inBlock) close(); else cur.lines.push(''); continue; }
    if (!cur) open(pendingName || `Parte ${++paragraph}`), (pendingName = null);
    cur.lines.push(line);
  }
  close();
  // Sin {key} válido se deduce; «Sol» o «A#» quedan con el nombre que usa la app.
  meta.key = keyInfo(meta.key) ? transposeKey(meta.key, 0) : adivinarTono(sections.map((s) => s.text).join('\n'));
  return { meta, sections, order };
}

/** Exporta una canción + versión como ChordPro. */
export function exportChordPro(song, arr) {
  const out = [];
  out.push(`{title: ${song.title}}`);
  if (song.artist) out.push(`{artist: ${song.artist}}`);
  if (arr?.key || song.key) out.push(`{key: ${arr?.key || song.key}}`);
  if (arr?.bpm || song.bpm) out.push(`{tempo: ${arr?.bpm || song.bpm}}`);
  if (song.time) out.push(`{time: ${song.time}}`);
  if (arr?.capo) out.push(`{capo: ${arr.capo}}`);
  out.push('');
  // La letra está guardada en el tono original: se escribe en el de la versión, que es el que dice {key}.
  const sube = arr?.key ? semisBetween(song.key, arr.key) : 0, bemoles = keyInfo(arr?.key || song.key)?.flats;
  const enTono = (t) => (sube ? t.replace(/\[([^\]]+)\]/g, (_, c) => `[${transposeChordText(c, sube, bemoles, 'auto')}]`) : t);
  let ultimoCoro = ''; // {chorus} repite el último coro escrito
  for (const o of arr?.order || song.sections.map((s) => ({ s: s.id }))) {
    const sec = song.sections.find((s) => s.id === o.s);
    if (!sec) continue;
    const kind = sectionKind(sec.name), nota = (o.note || '').replace(/[{}\n]/g, ' ').trim();
    if (nota) out.push(`{comment: ${nota}}`);
    if (kind === 'chorus' && ultimoCoro === sec.id) { out.push('{chorus}', ''); continue; }
    if (kind === 'chorus') ultimoCoro = sec.id;
    const tag = kind === 'chorus' ? 'soc' : kind === 'bridge' ? 'sob' : 'sov';
    const end = kind === 'chorus' ? 'eoc' : kind === 'bridge' ? 'eob' : 'eov';
    out.push(`{${tag}: ${sec.name}}`, enTono(sec.text), `{${end}}`, '');
  }
  return out.join('\n').trim() + '\n';
}

/** Texto plano con acordes encima de la letra (para copiar/pegar en WhatsApp). */
export function toPlainChart(chart, { chords = true } = {}) {
  const out = [];
  for (const sec of chart.sections) {
    out.push(sec.label.toUpperCase() + (sec.note ? ` (${sec.note})` : ''));
    if (sec.collapsed) { out.push(''); continue; }
    let antes = '';
    for (const l of sec.lines) {
      // Acordes solos y después letra sin acordes: sin este espacio parecerían los acordes de esa letra.
      if (chords && antes === 'chords' && l.t === 'lyric' && !l.segs.some((x) => x.chord)) out.push('');
      antes = l.t;
      if (l.t === 'blank') { out.push(''); continue; }
      if (l.t === 'note') { out.push(`(${l.text})`); continue; }
      let chordRow = '', lyric = '';
      for (const s of l.segs) {
        const c = s.chord ?? '';
        const start = lyric.length;
        if (c) { chordRow = chordRow.padEnd(start, ' ') + c; }
        lyric += s.text;
        if (c && lyric.length <= chordRow.length) lyric = lyric.padEnd(chordRow.length + 1, ' '); // siempre un espacio entre dos acordes
      }
      if (chords && chordRow.trim()) out.push(chordRow.replace(/\s+$/, ''));
      if (l.t === 'lyric') out.push(lyric.replace(/\s+$/, ''));
    }
    out.push('');
  }
  return out.join('\n').trim();
}
