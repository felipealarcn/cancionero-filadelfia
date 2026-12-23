import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText, importChordPro, exportChordPro, toPlainChart } from '../js/chordpro.js';
import { blankSong } from '../js/store.js';
import { buildChart } from '../js/chart.js';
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
test('el texto para copiar dice cuántas veces va cada parte', () => {
  const r = importPlainText('Coro (x2)\nC\nle le');
  const song = blankSong({ title: 'Prueba', key: 'C', sections: r.sections }); song.arrangements[0].order = r.order;
  assert.equal(toPlainChart(buildChart(song, song.arrangements[0], { repeats: 'full' })).split('\n')[0], 'CORO (x2)');
});
