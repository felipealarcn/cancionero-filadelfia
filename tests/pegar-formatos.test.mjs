import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText } from '../js/chordpro.js';
const leer = (t) => { const r = importPlainText(t); return r.order.map((o) => { const s = r.sections.find((x) => x.id === o.s); return [s.name, o.note, s.text]; }); };

test('las repeticiones del título quedan como nota de la sección', () => {
  for (const [t, name, note] of [['Coro (x2)', 'Coro', 'x2'], ['[Bridge 2x]', 'Puente', 'x2'], ['Puente x3', 'Puente', 'x3'], ['[Coro 2] (x4):', 'Coro 2', 'x4'], ['VERSO 1:', 'Verso 1', ''], ['Final 2 veces', 'Final', 'x2'], ['[Verse 2]', 'Verso 2', ''], ['Pre-Chorus', 'Pre-coro', '']])
    assert.deepEqual(leer(`${t}\nla la`), [[name, note, 'la la']], t);
});
test('«Coro (x2)» sin letra repite el coro ya escrito', () => {
  assert.deepEqual(leer('Coro\nla la\nVerso 1\nle le\nCoro (x2)').map((x) => x.slice(0, 2)), [['Coro', ''], ['Verso 1', ''], ['Coro', 'x2']]);
});
test('acordes entre paréntesis, con barras y con golpes', () => {
  assert.deepEqual(leer('Intro\n|Sol |Re / / |Mim7 ||')[0][2], '[Sol] [Re] [Mim7]');
  assert.deepEqual(leer('Coro\n(G)  (C)\nhey hey')[0][2], '[G]hey h[C]ey');
  assert.deepEqual(leer('Coro\n|G  |C\n la la')[0][2], ' [G]la [C]la');
  assert.deepEqual(leer('Coro\n|G      |C\nlinea de prueba')[0][2], '[G]linea de [C]prueba');
  assert.deepEqual(leer('Coro\nG7(b5)\nla')[0][2], '[G7(b5)]la');
});
test('una letra que empieza como título o como acorde sigue siendo letra', () => {
  assert.deepEqual(leer('Verso 1\nCoro de voces canta\nLa casa (Re)')[0][2], 'Coro de voces canta\nLa casa (Re)');
  assert.deepEqual(leer('Verso 1\nuno\n\ndos')[0][2], 'uno\n\ndos');
});
test('un acorde sobre la coma o el espacio va con la palabra que viene', () => {
  assert.equal(leer('Coro\nG             C\nSeñor, mi Dios, al contemplar')[0][2], '[G]Señor, mi Dios, [C]al contemplar');
  assert.equal(leer('Coro\nG          D       G\ncuán grande es Él')[0][2], '[G]cuán grande [D]es Él  [G]');
  assert.equal(leer('Coro\n    D\nhola   mundo')[0][2], 'hola[D]   mundo'); // hueco ancho: se respeta
  assert.equal(leer('Coro\n    D E\nhola mundo')[0][2], 'hola [D]m[E]undo');
  assert.equal(leer('Coro\n  A\nOh ¡gloria!')[0][2], 'Oh [A]¡gloria!');
});
