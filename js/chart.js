// Prepara y dibuja una canción lista para tocar.
import { h } from './ui.js';
import { parseLines, sectionKind } from './chordpro.js';
import { sigueA, heredado, conAcordes } from './gemelas.js';
import { parseChord, renderChord, keyInfo, semisBetween, transposeKey } from './chords.js';

export const KIND_LABEL = { intro: 'Intro', verse: 'Verso', pre: 'Pre-coro', chorus: 'Coro', bridge: 'Puente', inst: 'Instrumental', outro: 'Final', other: '' };

/**
 * song + versión -> cuadro. opts: {key, capo, notation, nashville, repeats}
 * key = tono en que se toca; capo = cejilla (se muestran las formas).
 */
export function buildChart(song, arr, opts = {}) {
  const playKey = opts.key || arr?.key || song.key || 'C';
  const capo = opts.capo ?? arr?.capo ?? 0;
  const shapesKey = transposeKey(playKey, -capo);
  const shift = (semisBetween(song.key, playKey) - capo + 24) % 12;
  const flats = keyInfo(shapesKey)?.flats ?? false;
  const tonic = opts.nashville ? keyInfo(song.key)?.semi ?? 0 : null;
  const fmt = (c) => {
    const ch = parseChord(c);
    return ch ? renderChord(ch, { shift, flats, notation: opts.notation || 'abc', tonic }) : c;
  };
  const seen = new Set();
  const sections = [];
  (arr?.order || song.sections.map((s) => ({ s: s.id }))).forEach((o, idx) => {
    const sec = song.sections.find((x) => x.id === o.s);
    if (!sec) return;
    const collapsed = seen.has(sec.id) && (opts.repeats || 'label') === 'label';
    seen.add(sec.id);
    // Una repetida sin acordes escritos se toca con los de la que tiene la misma letra.
    const de = conAcordes(sec) ? null : sigueA(song, sec);
    const lines = collapsed ? [] : parseLines(de ? heredado(de, sec) : sec.text).map((l) => (l.segs ? { ...l, segs: l.segs.map((s) => ({ ...s, chord: s.chord == null ? null : fmt(s.chord) })) } : l));
    sections.push({ id: sec.id, idx, label: sec.name, kind: sectionKind(sec.name), note: o.note || '', collapsed, lines });
  });
  return { playKey, shapesKey, capo, shift, sections };
}

const LETRA = /[\p{L}\p{N}'’]/u;
/** Corta los tramos para que una palabra con un acorde al medio pueda ir en un solo bloque (`junto`: pegado al anterior). */
export function enteras(segs) {
  const sale = [];
  for (const s of segs) {
    const antes = sale[sale.length - 1], corta = antes && LETRA.test(antes.text.slice(-1)) && LETRA.test(s.text[0] || '');
    if (!corta) { sale.push({ ...s }); continue; }
    // Del tramo de antes queda pegada solo su última palabra, si lo que hay delante alcanza a cubrir su acorde.
    const i = antes.text.search(/\S+$/u), cubre = (t, c) => t.length > (c || '').length + 1;
    if (!antes.junto && i > 0 && cubre(antes.text.slice(0, i), antes.chord)) { const cola = antes.text.slice(i); antes.text = antes.text.slice(0, i); sale.push({ chord: null, text: cola }); }
    // Y de este, su primera palabra.
    const j = s.text.search(/\s/), pal = j < 0 ? s.text : s.text.slice(0, j + 1);
    if (j >= 0 && s.text.length > pal.length && cubre(pal, s.chord)) sale.push({ chord: s.chord, text: pal, junto: true }, { chord: null, text: s.text.slice(j + 1) });
    else sale.push({ ...s, junto: true });
  }
  return sale;
}

export function renderChart(chart, { showChords = true, showNotes = true } = {}) {
  const root = h('div', { class: 'cn-chart' + (showChords ? '' : ' nochords') });
  for (const sec of chart.sections) {
    // Una sección sin ningún acorde no reserva el espacio de los acordes: la letra queda junta.
    const conAcordes = showChords && sec.lines.some((l) => l.segs?.some((s) => s.chord));
    const block = h('section', { class: 'cn-sec k-' + sec.kind + (sec.collapsed ? ' collapsed' : '') + (conAcordes ? '' : ' nochords'), 'data-idx': sec.idx });
    block.append(h('div', { class: 'cn-sec-label' }, h('span', { class: 'cn-chip k-' + sec.kind }, sec.label), sec.collapsed ? h('span', { class: 'cn-rep' }, '↺ repetir') : null));
    if (sec.note && showNotes) block.append(h('div', { class: 'cn-secnote' }, sec.note));
    for (const l of sec.lines) {
      if (l.t === 'blank') { block.append(h('div', { class: 'cn-gap' })); continue; }
      if (l.t === 'note') { block.append(h('div', { class: 'cn-inline-note' }, l.text)); continue; }
      if (!showChords && l.t === 'chords') continue;
      const row = h('div', { class: 'cn-line ' + l.t });
      if (!conAcordes) row.append(l.segs.map((s) => s.text).join(''));
      else for (const s of l.t === 'lyric' ? enteras(l.segs) : l.segs) {
        const parte = h('span', { class: 'cn-cs' + (s.chord && !s.text.trim() ? ' bare' : '') }, h('span', { class: 'cn-ch' }, s.chord ?? ' '), h('span', { class: 'cn-ly' }, s.text || (l.t === 'chords' ? ' ' : '')));
        // Un acorde sin letra debajo va pegado a la palabra anterior: si no caben, bajan juntos.
        // Y el que cae a mitad de una palabra va con el pedazo de antes: así nunca se lee «te a / doro».
        const antes = l.t === 'lyric' && (s.junto || (s.chord && !s.text)) ? row.lastElementChild : null;
        if (!antes) row.append(parte);
        else if (antes.classList.contains('cn-junto')) antes.append(parte);
        else { const junto = h('span', { class: 'cn-junto' }); antes.replaceWith(junto); junto.append(antes, parte); }
      }
      block.append(row);
    }
    root.append(block);
  }
  return root;
}
