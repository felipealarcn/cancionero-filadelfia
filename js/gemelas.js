// Partes repetidas: mismo tipo (verso, coro…) y misma letra llevan los mismos acordes,
// salvo que alguien decida cambiar una aparte (`propia`), y entonces toma otro nombre.
import { parseLines, sectionKind } from './chordpro.js';
import { copiarAcordes, separar, sinIndicacion, conIndicacion } from './tocar-acordes.js';

const cuerpo = (s) => sinIndicacion(s.text).resto;
const simple = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const conAcordes = (s) => /\[[^\]]+\]/.test(cuerpo(s));

/** Lo que hace iguales a dos partes: el tipo y la letra, línea por línea. Vacío si no tiene letra. */
export function firma(sec) {
  const letra = parseLines(cuerpo(sec)).filter((p) => p.t === 'lyric').map((p) => simple(p.segs.map((s) => s.text).join(''))).filter(Boolean);
  if (!letra.length) return '';
  const tipo = sectionKind(sec.name);
  return `${tipo === 'other' ? simple(sec.name).replace(/ \d+$/, '') : tipo}|${letra.join('/')}`;
}

/** El texto de `destino` con los acordes de `origen`; la indicación de cada una se queda donde está. */
export function heredado(origen, destino) {
  const a = cuerpo(origen), b = cuerpo(destino);
  return conIndicacion(sinIndicacion(destino.text).indicacion, separar(a).letra === separar(b).letra ? a : copiarAcordes(a, b));
}

/** La primera parte igual que tiene acordes: de ella salen los de las repetidas. */
function original(song, sec) {
  const f = firma(sec);
  return f ? song.sections.find((s) => !s.propia && conAcordes(s) && firma(s) === f) || null : null;
}

/** De qué parte toma los acordes, o null si tiene los suyos. */
export function sigueA(song, sec) {
  if (sec.propia) return null;
  const o = original(song, sec);
  return o && o !== sec && (!conAcordes(sec) || heredado(o, sec) === sec.text) ? o : null;
}

/** Pone en las repetidas los acordes que todavía no tienen escritos. Devuelve cuáles cambiaron. */
export function rellenar(song) {
  const cambiadas = [];
  for (const sec of song.sections) {
    const o = sigueA(song, sec);
    if (o && !conAcordes(sec)) { sec.text = heredado(o, sec); cambiadas.push(sec); }
  }
  return cambiadas;
}

/** «Coro» → «Coro 2»; «Coro 1» → «Coro 2», y si ese ya está, «Coro 1*». */
export function nombreVariante(song, nombre) {
  const usados = new Set(song.sections.map((s) => s.name.toLowerCase()));
  const limpio = nombre.replace(/\*+$/, ''), [, base, num] = limpio.match(/^(.*?)(?:\s+(\d+))?$/);
  const otro = `${base} ${(Number(num) || 1) + 1}`;
  if (!usados.has(otro.toLowerCase())) return otro;
  let r = `${limpio}*`;
  while (usados.has(r.toLowerCase())) r += '*';
  return r;
}

/**
 * Cambia el texto de una parte. Las repetidas que iban igual la siguen; si la que se cambió era
 * una repetida que quedó distinta, se le cambia el nombre. Devuelve las otras partes que cambiaron.
 */
export function cambiarTexto(song, sec, texto) {
  const f = firma(sec), antes = sec.text, o = original(song, sec);
  const aparte = sec.propia || (o && o !== sec && heredado(o, sec) !== antes);
  const siguen = aparte || !f ? [] : song.sections.filter((s) => s !== sec && !s.propia && firma(s) === f && (!conAcordes(s) || heredado(sec, s) === s.text));
  sec.text = texto;
  const cambiadas = siguen.filter((s) => { const t = heredado(sec, s); if (t === s.text) return false; s.text = t; return true; });
  const i = song.sections.indexOf(sec);
  const otra = f && song.sections.find((s, k) => s !== sec && !s.propia && (sec.propia || k < i) && conAcordes(s) && firma(s) === f);
  const distinta = !!otra && (sec.propia || conAcordes(sec)) && heredado(otra, sec) !== sec.text;
  if (distinta && sec.name.toLowerCase() === otra.name.toLowerCase()) { sec.era = sec.name; sec.name = nombreVariante(song, sec.name); }
  else if (!distinta && sec.era) { sec.name = sec.era; delete sec.era; }
  return cambiadas;
}
