import test from 'node:test';
import assert from 'node:assert/strict';
import { pasos, voces } from '../js/escuchar.js';

test('los pasos siguen el orden y cuentan el lugar de cada acorde en su parte', () => {
  const chart = { sections: [
    { idx: 0, label: 'Verso', lines: [{ t: 'lyric', segs: [{ chord: null, text: 'a' }, { chord: 'G', text: 'b' }, { chord: '(x2)', text: '' }] }, { t: 'blank' }, { t: 'lyric', segs: [{ chord: 'D/F#', text: 'c' }] }] },
    { idx: 1, label: 'Coro', lines: [{ t: 'chords', segs: [{ chord: 'Em', text: '' }] }] },
  ] };
  assert.deepEqual(pasos(chart).map((p) => [p.idx, p.n, p.nombre]), [[0, 0, 'G'], [0, 2, 'D/F#'], [1, 0, 'Em']]);
});

test('voces: bajo abajo y tríada encima', () => {
  assert.deepEqual(voces('C'), { bajo: 36, altas: [48, 52, 55] });
  assert.deepEqual(voces('D/F#'), { bajo: 42, altas: [50, 54, 57] });
  assert.equal(voces('N.C.'), null);
});
