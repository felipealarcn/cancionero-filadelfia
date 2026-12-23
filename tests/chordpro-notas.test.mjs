import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText, importChordPro, exportChordPro } from '../js/chordpro.js';
import { blankSong } from '../js/store.js';
const partes = (r) => r.order.map((o) => [r.sections.find((s) => s.id === o.s).name, o.note]);

test('las notas de cada parte sobreviven a exportar e importar', () => {
  const r = importPlainText('Verso 1\nG\nla la\nCoro (x2)\nC\nle le\nVerso 2\nli li\nCoro');
  const song = blankSong({ title: 'Prueba', sections: r.sections }); song.arrangements[0].order = r.order;
  song.arrangements[0].order[3].note = 'solo {voces}';
  assert.deepEqual(partes(importChordPro(exportChordPro(song, song.arrangements[0]))), [['Verso 1', ''], ['Coro', 'x2'], ['Verso 2', ''], ['Coro', 'solo  voces']]);
});
test('un comentario antes de un párrafo sin nombre sigue siendo su nombre', () => {
  assert.deepEqual(partes(importChordPro('{c: Verso 1}\n[G]la\n\n{c: suave}\n{soc}\n[C]le\n{eoc}\n\nli')), [['Verso 1', ''], ['Coro', 'suave'], ['Parte 1', '']]);
});
