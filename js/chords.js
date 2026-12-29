// Motor de acordes: lectura (C D E y Do Re Mi), transposición, notación, grados Nashville y escalas.
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const LATIN = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]);
const LATIN_IDX = { do: 0, re: 1, mi: 2, fa: 3, sol: 4, la: 5, si: 6 };
const NASH = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
const SUFFIX_OK = /^(?:maj|Maj|MAJ|min|Min|alt|dim|aug|sus|add|no|mi|m|M|o(?=7)|\^|\+|°|º|ø|-|Δ|\d+|\(|\)|#|b|♯|♭|,|\.|\/[#b]?\d+)*$/;

export const KEYS_MAJOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const KEYS_MINOR = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];

function readNote(s, latin) {
  let n, len;
  if (latin) {
    const m = /^(sol|do|re|mi|fa|la|si)/i.exec(s);
    if (!m) return null;
    n = LATIN_IDX[m[1].toLowerCase()];
    len = m[1].length;
  } else {
    const m = /^[A-G]/.exec(s);
    if (!m) return null;
    n = LETTERS.indexOf(m[0]);
    len = 1;
  }
  let a = 0;
  const c = s[len];
  if (c === '#' || c === '♯') { a = 1; len++; } else if (c === 'b' || c === '♭') { a = -1; len++; }
  return { n, a, len };
}

/** Lee un acorde ("Sol#m7/Re", "Bb", "C6/9"). Devuelve null si no es un acorde. */
export function parseChord(input, strict = false) {
  const s = String(input ?? '').trim();
  if (!s) return null;
  for (const latin of [true, false]) {
    const r = readNote(s, latin);
    if (!r) continue;
    if (strict && latin && !/^[A-Z]/.test(s)) continue;
    let rest = s.slice(r.len);
    let bass = null;
    const i = rest.lastIndexOf('/');
    if (i >= 0) {
      const after = rest.slice(i + 1);
      let b = readNote(after, true);
      if (!(b && b.len === after.length)) b = readNote(after, false);
      if (b && b.len === after.length) { bass = { n: b.n, a: b.a }; rest = rest.slice(0, i); }
      else if (!/^[#b]?\d+[)+-]*$/.test(after)) continue; // «C6/9», «A7(4/9)»
    }
    if (!SUFFIX_OK.test(rest)) continue;
    return { n: r.n, a: r.a, suffix: rest, bass, latin };
  }
  return null;
}

const semi = (n, a) => (NAT[n] + a + 120) % 12;
export const chordSemi = (ch) => semi(ch.n, ch.a);
const toLatin = (name) => LATIN[LETTERS.indexOf(name[0])] + name.slice(1);
const accStr = (a) => (a > 0 ? '#' : a < 0 ? 'b' : '');

function noteName(note, shift, flats, notation, latinSrc) {
  let name;
  if (shift === 0) name = LETTERS[note.n] + accStr(note.a);
  else name = (flats ? FLATS : SHARPS)[(semi(note.n, note.a) + shift + 120) % 12];
  const latin = notation === 'latin' || (notation === 'auto' && latinSrc);
  return latin ? toLatin(name) : name;
}

/** Escribe un acorde. opts: {shift, flats, notation:'abc'|'latin'|'auto', tonic: semitono para grados} */
export function renderChord(ch, { shift = 0, flats = false, notation = 'abc', tonic = null } = {}) {
  let root, bass = '';
  if (tonic != null) {
    root = NASH[(chordSemi(ch) - tonic + 120) % 12];
    if (ch.bass) bass = NASH[(semi(ch.bass.n, ch.bass.a) - tonic + 120) % 12];
  } else {
    root = noteName(ch, shift, flats, notation, ch.latin);
    if (ch.bass) bass = noteName(ch.bass, shift, flats, notation, ch.latin);
  }
  return root + ch.suffix + (bass ? '/' + bass : '');
}

/** Información de un tono ("G", "Em", "Sol", "Lam"). */
export function keyInfo(key) {
  const ch = parseChord(key);
  if (!ch) return null;
  const minor = /^(?:m(?!aj)|min|-)/.test(ch.suffix);
  const s = chordSemi(ch);
  let flats;
  if (ch.a < 0) flats = true;
  else if (ch.a > 0) flats = false;
  else flats = FLAT_MAJOR.has(minor ? (s + 3) % 12 : s);
  return { semi: s, minor, flats, ch };
}

export function semisBetween(fromKey, toKey) {
  const a = keyInfo(fromKey), b = keyInfo(toKey);
  if (!a || !b) return 0;
  return (b.semi - a.semi + 12) % 12;
}

/** Transpone un tono; devuelve el nombre canónico en cifrado americano. */
export function transposeKey(key, shift) {
  const k = keyInfo(key);
  if (!k) return key;
  const s = (k.semi + shift + 120) % 12;
  return k.minor ? KEYS_MINOR[s] : KEYS_MAJOR[s];
}

export function formatKey(key, notation = 'abc') {
  const ch = parseChord(key);
  if (!ch) return key || '';
  return renderChord(ch, { notation: notation === 'auto' ? 'auto' : notation });
}

/** Transpone todos los acordes de una línea ya parseada; usado por la vista. */
export function transposeChordText(text, shift, flats, notation) {
  const ch = parseChord(text);
  if (!ch) return text;
  return renderChord(ch, { shift, flats, notation });
}

const DEG_MAJOR = [
  ['I', ''], ['ii', 'm'], ['iii', 'm'], ['IV', ''], ['V', ''], ['vi', 'm'], ['vii°', 'dim'],
];
const DEG_MINOR = [
  ['i', 'm'], ['ii°', 'dim'], ['III', ''], ['iv', 'm'], ['v', 'm'], ['VI', ''], ['VII', ''],
];
/** Las siete notas de la escala, cada una con su letra: en Fa♯ la séptima es Mi♯, no Fa. */
function notasDeEscala(k) {
  const pasos = k.minor ? MINOR_STEPS : MAJOR_STEPS;
  const bien = pasos.map((st, i) => {
    const n = (k.ch.n + i) % 7, a = ((k.semi + st - NAT[n] + 18) % 12) - 6;
    return Math.abs(a) > 1 ? null : LETTERS[n] + accStr(a);
  });
  return bien.includes(null) ? pasos.map((st) => (k.flats ? FLATS : SHARPS)[(k.semi + st) % 12]) : bien; // Sol♯ mayor pediría dobles sostenidos
}
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];

/** Escala diatónica del tono con grados: [{deg, chord, quality, semi}] */
export function diatonic(key, notation = 'abc') {
  const k = keyInfo(key);
  if (!k) return [];
  const steps = k.minor ? MINOR_STEPS : MAJOR_STEPS;
  const degs = k.minor ? DEG_MINOR : DEG_MAJOR;
  const nombres = notasDeEscala(k);
  return steps.map((st, i) => {
    const s = (k.semi + st) % 12;
    const name = nombres[i];
    const root = notation === 'latin' ? toLatin(name) : name;
    const q = degs[i][1];
    const suffix = q === 'dim' ? (notation === 'latin' ? 'dim' : 'dim') : q;
    return { deg: degs[i][0], chord: root + suffix, root, quality: q, semi: s };
  });
}

/** Notas de la escala (solo nombres), para mostrar "G · Am · Bm…". */
export function scaleNotes(key, notation = 'abc') {
  const k = keyInfo(key);
  if (!k) return [];
  return notasDeEscala(k).map((name) => (notation === 'latin' ? toLatin(name) : name));
}

/** Frecuencias (Hz) de una tríada para pads: tónica en octava grave. */
export function padFrequencies(key) {
  const k = keyInfo(key);
  const root = k ? k.semi : 0;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const base = 48 + root; // C3 + tonica
  const third = k && k.minor ? 3 : 4;
  return [midi(base - 12), midi(base), midi(base + 7), midi(base + 12 + third), midi(base + 12)];
}
