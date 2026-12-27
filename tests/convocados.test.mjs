// Avisar «No puedo» sin estar convocado no te mete en el equipo que se repite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equipoAnterior, convocado } from '../js/historial.js';

test('solo avisó que no podía: no cuenta como equipo', () => {
  assert.equal(convocado({ pid: 'a', status: 'no', role: '' }), false);
  assert.equal(convocado({ pid: 'a', status: 'no', role: 'Bajo' }), true);
  assert.equal(convocado({ pid: 'a', status: 'pending', role: '' }), true);
  const soloAviso = { id: '2', date: '2027-01-10', team: [{ pid: 'a', status: 'no', role: '' }] };
  const conEquipo = { id: '1', date: '2027-01-03', team: [{ pid: 'b', status: 'yes', role: 'Bajo' }] };
  assert.equal(equipoAnterior([conEquipo, soloAviso], { id: '3', date: '2027-01-17' }).id, '1');
});
