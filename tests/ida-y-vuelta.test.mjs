import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText, importChordPro, exportChordPro, toPlainChart, parseLines } from '../js/chordpro.js';
import { buildChart } from '../js/chart.js';
import { blankSong } from '../js/store.js';
// Copiar una canción (como texto o ChordPro) y volver a pegarla devuelve los mismos acordes y la misma letra.
let x = 5; const az = () => (x = (x * 16807) % 2147483647) / 2147483647, n = (k) => Math.floor(az() * k), uno = (l) => l[n(l.length)];
const W = 'Santo eres Señor digno de toda gloria a ti la honra mi alma te alaba cantaré por siempre tu amor es fiel Dios no hay otro como tú'.split(' ');
const C = ['C', 'G', 'Am7', 'F#m', 'Bb', 'D/F#', 'Cmaj7', 'Esus4', 'Sol', 'Lam', 'Re/Fa#', 'Bdim', 'A7', 'E'];
const linea = () => { let s = ''; const k = 1 + n(6); for (let i = 0; i < k; i++) { if (az() < 0.4) s += `[${uno(C)}]`; s += uno(W) + (i < k - 1 ? ' ' : ''); } return az() < 0.15 ? `${s}[${uno(C)}]` : s; };
const plano = (secs) => secs.map((s) => parseLines(s.text).filter((l) => l.t !== 'blank').map((l) => [l.segs.map((g) => g.chord).filter(Boolean), l.segs.map((g) => g.text).join('').trim().replace(/\s+/g, ' ')]));

test('ida y vuelta al azar', () => {
  for (let k = 0; k < 600; k++) {
    const sections = ['Verso 1', 'Coro', 'Verso 2', 'Puente'].slice(0, 1 + n(4)).map((name, i) => ({ id: `s${i}`, name, text: Array.from({ length: 1 + n(4) }, () => (az() < 0.1 ? `[${uno(C)}] [${uno(C)}]` : linea())).join('\n') }));
    const song = blankSong({ title: 'X', key: 'C', sections }), arr = song.arrangements[0], quiero = plano(sections);
    const texto = toPlainChart(buildChart(song, arr, { key: 'C', capo: 0, notation: 'auto', repeats: 'full' }));
    assert.deepEqual(plano(importPlainText(texto).sections), quiero, texto);
    assert.deepEqual(plano(importChordPro(exportChordPro(song, arr)).sections), quiero);
  }
});
test('dos acordes seguidos no se pegan', () => {
  assert.match(toPlainChart(buildChart(blankSong({ key: 'C', sections: [{ id: 'a', name: 'Intro', text: '[G] [C]' }] }), null, { key: 'C' })), /\nG +C$/);
});
