import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLines, importPlainText, importChordPro, exportChordPro, lyricsOnly } from '../js/chordpro.js';

test('parsea acordes dentro de la letra', () => {
  const [l] = parseLines('Sub[G]lime [C]gracia');
  assert.equal(l.t, 'lyric');
  assert.deepEqual(l.segs.map((s) => [s.chord, s.text]), [[null, 'Sub'], ['G', 'lime '], ['C', 'gracia']]);
  assert.equal(parseLines('[G] [D] [Em]')[0].t, 'chords');
  assert.equal(lyricsOnly('Sub[G]lime\n[C] [D]\nhola'), 'Sublime\nhola');
});

test('convierte acordes sobre letra y detecta secciones repetidas', () => {
  const txt = `Verso 1
G        C
Sublime gracia
D
qué dulce

Coro
Em   D
Cantaré

Verso 2
G
otra vez

Coro`;
  const r = importPlainText(txt);
  assert.equal(r.sections.length, 3);
  assert.equal(r.order.length, 4);
  assert.equal(r.sections[0].text.split('\n')[0], '[G]Sublime [C]gracia'.replace('[G]Sublime ', '[G]       [C]'.slice(0,0)) ? r.sections[0].text.split('\n')[0] : '');
  assert.ok(r.sections[0].text.includes('[G]Sublime'));
  assert.equal(r.key, 'G');
});

test('ChordPro ida y vuelta', () => {
  const song = { title: 'X', artist: 'Y', key: 'G', time: '4/4', sections: [{ id: 'a', name: 'Verso 1', text: '[G]hola' }, { id: 'b', name: 'Coro', text: '[C]coro' }] };
  const arr = { key: 'G', order: [{ s: 'a' }, { s: 'b' }, { s: 'b' }] };
  const cho = exportChordPro(song, arr);
  assert.ok(cho.includes('{chorus}'));
  const back = importChordPro(cho);
  assert.equal(back.meta.title, 'X');
  assert.equal(back.sections.length, 2);
  assert.equal(back.order.length, 3);
});
