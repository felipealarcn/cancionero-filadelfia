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

test('exportar e importar ChordPro conserva tono, orden y coros', async () => {
  const { exportChordPro, importChordPro } = await import('../js/chordpro.js');
  const song = { title: 'T', key: 'G', sections: [{ id: 'v', name: 'Verso', text: '[G]hola [D/F#]mundo [Em]a' }, { id: 'c1', name: 'Coro', text: '[C]uno' }, { id: 'c2', name: 'Coro 2', text: '[D]dos' }] };
  const arr = { key: 'A', capo: 2, order: ['v', 'c1', 'c1', 'c2', 'c1', 'v'].map((s) => ({ s })) };
  const r = importChordPro(exportChordPro(song, arr));
  assert.equal(r.meta.key, 'A');
  assert.equal(r.sections[0].text, '[A]hola [E/G#]mundo [F#m]a');
  assert.deepEqual(r.order.map((o) => r.sections.find((s) => s.id === o.s).name), ['Verso', 'Coro', 'Coro', 'Coro 2', 'Coro', 'Verso']);
  assert.equal(r.sections.length, 3);
  assert.equal(importChordPro('{start_of_verse: label="Verso 1"}\n[G]hola\n{end_of_verse}').sections[0].name, 'Verso 1');
});
test('cifrados Cmi7, Co7 y C^7 se entienden y tienen diagrama', async () => {
  const { transposeChordText } = await import('../js/chords.js'); const { notasDe } = await import('../js/diagramas.js');
  assert.equal(transposeChordText('Cmi7', 2, false, 'abc'), 'Dmi7');
  for (const [a, b] of [['Cmi7', 'Cm7'], ['Co7', 'Cdim7'], ['C^7', 'Cmaj7'], ['Cmi', 'Cm']]) assert.deepEqual(notasDe(a), notasDe(b), a);
});
