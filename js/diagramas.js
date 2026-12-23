// Diagramas de acordes para guitarra y piano. Solo las funciones svg* necesitan DOM.
import { parseChord, chordSemi } from './chords.js';

export const AFINACION = [4, 9, 2, 7, 11, 4]; // EADGBE, de la 6.ª a la 1.ª cuerda
const NOMBRES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Calidades soportadas: intervalos desde la tónica. */
export const CALIDADES = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], mmaj7: [0, 3, 7, 11],
  m7b5: [0, 3, 6, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7],
  '7sus4': [0, 5, 7, 10], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 2], maj9: [0, 4, 7, 11, 2],
  m9: [0, 3, 7, 10, 2], add9: [0, 4, 7, 2], madd9: [0, 3, 7, 2], '6/9': [0, 4, 7, 9, 2], 5: [0, 7],
  11: [0, 4, 7, 10, 2, 5], 13: [0, 4, 7, 10, 2, 9], '7b5': [0, 4, 6, 10], '7#5': [0, 4, 8, 10],
  '7b9': [0, 4, 7, 10, 1], '7#9': [0, 4, 7, 10, 3], 'maj7#5': [0, 4, 8, 11], maj7b5: [0, 4, 6, 11], 'm7#5': [0, 3, 8, 10],
};
const ALIAS = {
  '+': 'aug', sus: 'sus4', 4: 'sus4', '7sus': '7sus4', add2: 'add9', madd2: 'madd9', '69': '6/9', 2: 'add9', '7+5': '7#5', '+7': '7#5',
  aug7: '7#5', '7+': '7#5', 'm7-5': 'm7b5', '7-5': '7b5', '7+9': '7#9', '7-9': '7b9', M: '',
};

function normalizar(suf) {
  return suf.replace(/Maj|MAJ|Min/g, (x) => x.toLowerCase()).replace(/[(),.\s]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b')
    .replace(/ø7?/g, 'm7b5').replace(/°/g, 'dim').replace(/^o(?=7)/, 'dim').replace(/\^7?/, 'maj7').replace(/^(min|mi|-)/, 'm')
    .replace(/Δ7?|M(?=\d)|maj(?=\d)/g, 'maj').replace(/^(m?)maj$/, '$1maj7').replace(/^maj6/, '6')
    .replace(/^(m?)Δ/, '$1maj');
}

function calidadDe(suffix) {
  let s = normalizar(suffix);
  s = ALIAS[s] ?? s;
  if (s === 'maj') s = 'maj7';
  if (Object.hasOwn(CALIDADES, s)) return { q: s, exacto: true };
  // Simplificación: conserva la familia (menor, disminuido, sus...) y la séptima.
  const menor = /^m(?!aj)/.test(s);
  let q;
  if (/^dim/.test(s)) q = /7/.test(s) ? 'dim7' : 'dim';
  else if (/^(aug|\+)/.test(s)) q = 'aug';
  else if (/sus2/.test(s)) q = 'sus2';
  else if (/sus/.test(s)) q = /7|9|11|13/.test(s) ? '7sus4' : 'sus4';
  else if (/maj(7|9|11|13)/.test(s)) q = menor ? 'mmaj7' : 'maj7';
  else if (/^m?(7|9|11|13)/.test(s)) q = menor ? 'm7' : '7';
  else if (/^m?6/.test(s)) q = menor ? 'm6' : '6';
  else q = menor ? 'm' : '';
  return { q, exacto: false };
}

function analizar(chord) {
  const ch = parseChord(chord);
  if (!ch) return null;
  const root = chordSemi(ch);
  let bass = ch.bass ? chordSemi(ch.bass) : null;
  if (bass === root) bass = null;
  const { q, exacto } = calidadDe(ch.suffix);
  return { root, bass, q, exacto, pcs: CALIDADES[q].map((i) => (root + i) % 12) };
}

export function notasDe(chord) {
  const a = analizar(chord);
  return a && { root: a.root, bass: a.bass, pcs: a.pcs, exacto: a.exacto };
}

// ---------- Guitarra ----------

/* Formas habituales, de la 6.ª a la 1.ª cuerda ('x' = no se toca). Tras ':' va la cejilla. */
export const ABIERTAS = {
  C: 'x32010', A: 'x02220', G: '320003', E: '022100', D: 'xx0232', Am: 'x02210', Em: '022000', Dm: 'xx0231', F: '133211:1',
  B7: 'x21202', G7: '320001', C7: 'x32310', D7: 'xx0212', E7: '020100', A7: 'x02020', Am7: 'x02010', Em7: '020000',
  Dm7: 'xx0211:1', Bm7: 'x20202', Cmaj7: 'x32000', Fmaj7: 'xx3210', Gmaj7: '320002', Amaj7: 'x02120', Dmaj7: 'xx0222:2', Emaj7: '021100',
  Dsus4: 'xx0233', Asus4: 'x02230', Esus4: '022200', Asus2: 'x02200', Dsus2: 'xx0230', E7sus4: '020200', A7sus4: 'x02030', D7sus4: 'xx0213',
  Cadd9: 'x32030', Gadd9: '320203', C6: 'x32210', G6: '320000', D6: 'xx0202', Am6: 'x02212', Em6: '022020',
  'G/B': 'x20003', 'D/F#': '200232', 'C/G': '332010', 'C/E': '032010', 'C/B': 'x22010', 'A/C#': 'x42220', 'D/A': 'x00232', 'G/D': 'xx0003',
  'G/F#': '2x0003', 'Am/G': '3x2210', 'Am/E': '002210', 'Am/C': 'x32210', 'F/C': 'x33211:1', 'F/A': 'x03211:1', 'F/G': '3x3211:1',
  'E/G#': '4x2100', 'D/C': 'x30232', 'Em/B': 'x22000', 'Em/D': 'xx0000',
};

/* Formas movibles: desplazamiento respecto del traste de la tónica (en la 6.ª, 5.ª o 4.ª cuerda). */
export const MOVIBLES = [
  { cuerda: 0, formas: {
    '': '0 2 2 1 0 0', m: '0 2 2 0 0 0', 7: '0 2 0 1 0 0', maj7: '0 x 1 1 0 x', m7: '0 2 0 0 0 0', mmaj7: '0 2 1 0 0 0',
    m7b5: '0 x 0 0 -1 x', dim: '0 1 2 0 x x', dim7: '0 x -1 0 -1 x', aug: '0 x 2 1 1 x', sus4: '0 2 2 2 0 0', '7sus4': '0 2 0 2 0 0',
    6: '0 x -1 1 0 x', m6: '0 x -1 0 0 x', 9: '0 x 0 1 0 2', maj9: '0 x 1 1 0 2', m9: '0 x 0 0 0 2', add9: '0 x 2 1 x 2',
    madd9: '0 x 2 0 x 2', '6/9': '0 -1 -1 -1 0 0', 5: '0 2 2 x x x', 11: '0 x 0 1 -2 x', 13: '0 x 0 1 2 x', '7b5': '0 x 0 1 -1 x',
    '7#5': '0 x 0 1 1 x', '7b9': '0 x 0 1 0 1', '7#9': '0 x 0 1 x 3', 'maj7#5': '0 x 1 1 1 x', maj7b5: '0 x 1 1 -1 x', 'm7#5': '0 x 0 0 1 x',
  } },
  { cuerda: 1, formas: {
    '': 'x 0 2 2 2 0', m: 'x 0 2 2 1 0', 7: 'x 0 2 0 2 0', maj7: 'x 0 2 1 2 0', m7: 'x 0 2 0 1 0', mmaj7: 'x 0 2 1 1 0',
    m7b5: 'x 0 1 0 1 x', dim: 'x 0 1 2 1 x', dim7: 'x 0 1 -1 1 x', aug: 'x 0 -1 -2 -2 x', sus2: 'x 0 2 2 0 0', sus4: 'x 0 2 2 3 0',
    '7sus4': 'x 0 2 0 3 0', 6: 'x 0 2 2 2 2', m6: 'x 0 2 2 1 2', 9: 'x 0 -1 0 0 0', maj9: 'x 0 -1 1 0 x', m9: 'x 0 -2 0 0 x',
    add9: 'x 0 -1 -3 0 x', madd9: 'x 0 -2 -3 0 x', '6/9': 'x 0 -1 -1 0 0', 5: 'x 0 2 2 x x', 11: 'x 0 -1 0 -2 -2', 13: 'x 0 -1 0 0 2',
    '7b5': 'x 0 1 0 2 x', '7#5': 'x 0 x 0 2 1', '7b9': 'x 0 -1 0 -1 x', '7#9': 'x 0 -1 0 1 x', 'maj7#5': 'x 0 3 1 2 x',
    maj7b5: 'x 0 1 1 2 x', 'm7#5': 'x 0 3 0 1 x',
  } },
  { cuerda: 2, formas: {
    '': 'x x 0 2 3 2', m: 'x x 0 2 3 1', 7: 'x x 0 2 1 2', maj7: 'x x 0 2 2 2', m7: 'x x 0 2 1 1', sus2: 'x x 0 2 3 0',
    sus4: 'x x 0 2 3 3', m7b5: 'x x 0 1 1 1', dim7: 'x x 0 1 0 1',
  } },
];

/** Primera y última cuerda que cubre una cejilla en el traste c (puede ser parcial), o null. */
export function tramoCejilla(t, c) {
  let mejor = null, tramo = [];
  [...t, 0].forEach((f, i) => {
    if (i === 6 || (f >= 0 && f < c)) {
      if (tramo.length > 1 && (!mejor || tramo.length > mejor.n)) mejor = { i: tramo[0], j: tramo.at(-1), n: tramo.length };
      tramo = [];
    } else if (f === c) tramo.push(i);
  });
  // Más allá de la cejilla (hacia la 1.ª) no puede sonar nada más abajo: el mismo dedo lo taparía.
  if (!mejor || t.slice(mejor.j + 1).some((f) => f >= 0 && f < c)) return null;
  return mejor;
}

/** Traste de la cejilla (0 si no hace falta) y dedos necesarios. */
function digitacion(t) {
  const pisadas = t.filter((f) => f > 0);
  const min = Math.min(...pisadas);
  let mejor = { cejilla: 0, dedos: pisadas.length };
  for (const c of new Set(pisadas)) {
    const tramo = tramoCejilla(t, c);
    if (!tramo) continue;
    const dedos = 1 + pisadas.length - tramo.n;
    const clasica = c === min && !t.includes(0) && t.findIndex((f) => f >= 0) === tramo.i;
    if (dedos < mejor.dedos && (clasica || pisadas.length > 4)) mejor = { cejilla: c, dedos };
  }
  return mejor;
}

function tocable(t) {
  if (t.some((f) => f < -1)) return false;
  const p = t.filter((f) => f > 0);
  return !p.length || (Math.max(...p) - Math.min(...p) <= 3 && digitacion(t).dedos <= 4);
}

function posicion(trastes, cejilla = digitacion(trastes).cejilla) {
  const p = trastes.filter((f) => f > 0);
  const base = !p.length || Math.max(...p) <= 4 ? 1 : Math.min(...p);
  return { trastes, cejilla, base };
}

function abiertas(a) {
  const out = [];
  for (const [nombre, def] of Object.entries(ABIERTAS)) {
    const n = analizar(nombre);
    if (n.root !== a.root || n.q !== a.q || n.bass !== a.bass) continue;
    const [f, c] = def.split(':');
    out.push(posicion([...f].map((x) => (x === 'x' ? -1 : Number(x))), Number(c || 0)));
  }
  return out;
}

/** Todas las formas movibles de la calidad, sin bajo invertido, de la más usual a la menos. */
function movibles(a) {
  const out = [];
  for (const { cuerda, formas } of MOVIBLES) {
    if (!formas[a.q]) continue;
    const off = formas[a.q].split(' ').map((x) => (x === 'x' ? null : Number(x)));
    let r = (a.root - AFINACION[cuerda] + 12) % 12;
    if (off.some((o) => o != null && r + o < 0)) r += 12;
    const t = off.map((o) => (o == null ? -1 : r + o));
    if (tocable(t)) out.push({ t, orden: (cuerda === 2 ? 100 : 0) + Math.max(...t) });
  }
  return out.sort((x, y) => x.orden - y.orden).map((x) => x.t);
}

/** Deriva formas con bajo invertido: pone el bajo en la 6.ª, 5.ª o 4.ª cuerda y calla las anteriores. */
function conBajo(a) {
  const out = [];
  const tercera = a.pcs.find((pc) => [3, 4].includes((pc - a.root + 12) % 12) && !(a.q === '7#9' && (pc - a.root + 12) % 12 === 3));
  for (const forma of movibles(a)) {
    for (let i = 0; i < 3; i++) {
      for (let f = (a.bass - AFINACION[i] + 12) % 12; f <= 15; f += 12) {
        const t = forma.map((x, k) => (k < i ? -1 : k === i ? f : x));
        const sonando = t.flatMap((x, k) => (x < 0 ? [] : [(AFINACION[k] + x) % 12]));
        if (sonando.length >= 3 && sonando.includes(a.root) && (tercera == null || sonando.includes(tercera)) && tocable(t)) out.push(t);
      }
    }
  }
  const sonoras = (t) => t.filter((x) => x >= 0).length;
  return out.sort((x, y) => Math.max(...x) - Math.max(...y) || sonoras(y) - sonoras(x)).map((t) => posicion(t));
}

function unicas(lista) {
  const vistas = new Set();
  return lista.filter((p) => !vistas.has(String(p.trastes)) && vistas.add(String(p.trastes))).slice(0, 3);
}

export function guitarra(chord) {
  const a = analizar(chord);
  if (!a) return [];
  if (a.bass != null) {
    const propias = abiertas(a);
    const lista = unicas([...propias, ...conBajo(a)]);
    if (lista.length) return lista;
  }
  const simple = { ...a, bass: null };
  const lista = unicas([...abiertas(simple), ...movibles(simple).map((t) => posicion(t))]);
  return a.bass == null ? lista : lista.map((p) => ({ ...p, sinBajo: true }));
}

// ---------- Dibujo ----------

function el(tag, attrs, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
const ACENTO = 'var(--chord, currentColor)';
const linea = (x1, y1, x2, y2, w = 1) => el('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': w, 'stroke-linecap': 'round', opacity: w > 1 ? 1 : 0.35 });
const texto = (x, y, s, size = 11) => el('text', { x, y, fill: 'currentColor', 'font-size': size, 'text-anchor': 'middle' }, s);

export function svgGuitarra(pos) {
  const { trastes, cejilla, base } = pos;
  const x = (i) => 14 + i * 14, y0 = 24, alto = 22;
  const yDe = (f) => y0 + (f - base + 0.5) * alto;
  const desc = trastes.map((f) => (f < 0 ? 'x' : f)).join(' ');
  const s = el('svg', {
    viewBox: '0 0 112 118', width: 120, height: 126, role: 'img', class: 'cn-diag-guitarra',
    'aria-label': `Guitarra, cuerdas 6.ª a 1.ª: ${desc}` + (cejilla ? `; cejilla en el traste ${cejilla}` : '') + (pos.sinBajo ? '; sin el bajo invertido' : ''),
  });
  for (let i = 0; i < 6; i++) s.append(linea(x(i), y0, x(i), y0 + 4 * alto));
  for (let j = 0; j <= 4; j++) s.append(linea(x(0), y0 + j * alto, x(5), y0 + j * alto, j === 0 && base === 1 ? 2.5 : 1));
  if (base > 1) s.append(texto(101, y0 + alto / 2 + 4, `${base}.º`));
  if (cejilla) {
    const { i, j } = tramoCejilla(trastes, cejilla);
    s.append(el('rect', { x: x(i) - 3.5, y: yDe(cejilla) - 3.5, width: x(j) - x(i) + 7, height: 7, rx: 3.5, style: `fill:${ACENTO}` }));
  }
  trastes.forEach((f, i) => {
    if (f <= 0) s.append(texto(x(i), 18, f < 0 ? '×' : '○', f < 0 ? 12 : 9));
    else s.append(el('circle', { cx: x(i), cy: yDe(f), r: 5.5, style: `fill:${ACENTO}` }));
  });
  return s;
}

// El piano va siempre con teclas claras y negras de verdad, también en tema oscuro.
const MARFIL = '#ffffff', EBANO = '#191617', EN_CLARA = '#8f2140', EN_NEGRA = '#f0a3b7';
const BLANCAS = [0, 2, 4, 5, 7, 9, 11];

/** Teclas (0-23, dos octavas desde Do) que se marcan, con el bajo por debajo del acorde. */
export function teclasDe({ root, bass, pcs }) {
  const inicio = bass != null && root < bass ? root + 12 : root;
  const teclas = pcs.filter((pc) => pc !== bass).map((pc) => {
    const p = inicio + ((pc - root + 12) % 12);
    return p > 23 ? p - 12 : p;
  });
  return { teclas, bajo: bass };
}

export function svgPiano(notas) {
  const { teclas, bajo } = teclasDe(notas);
  const label = `Piano: ${notas.pcs.map((p) => NOMBRES[p]).join(' ')}` + (bajo != null ? `, bajo ${NOMBRES[bajo]}` : '');
  const s = el('svg', { viewBox: '0 0 254 92', width: 260, height: 94, role: 'img', class: 'cn-diag-piano', 'aria-label': label });
  const punto = (cx, cy, r, esBajo, color) => el('circle', esBajo
    ? { cx, cy, r: r - 1, style: `fill:none;stroke:${color};stroke-width:3` }
    : { cx, cy, r, style: `fill:${color}` });
  const negras = [];
  let blanca = 0;
  for (let n = 0; n < 24; n++) {
    const marcada = teclas.includes(n) || n === bajo;
    if (BLANCAS.includes(n % 12)) {
      const x = 1 + blanca++ * 18;
      s.append(el('rect', { x, y: 1, width: 18, height: 90, fill: MARFIL, stroke: '#cfcac9', rx: 2 }));
      if (marcada) s.append(punto(x + 9, 76, 6.5, n === bajo, EN_CLARA));
    } else {
      const x = 1 + blanca * 18 - 6;
      negras.push(el('rect', {
        x, y: 1, width: 12, height: 56, fill: EBANO, rx: 2,
      }));
      if (marcada) negras.push(punto(x + 6, 46, 5, n === bajo, EN_NEGRA));
    }
  }
  s.append(...negras);
  return s;
}
