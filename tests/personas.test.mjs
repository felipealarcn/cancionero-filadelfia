import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciales, enLista, parteDeRoles, ROLES } from '../js/roles.js';
import { turnosDe, porRol } from '../js/historial.js';

test('iniciales y listas de roles', () => {
  assert.equal(iniciales('  ana maría pérez '), 'AM'); assert.equal(iniciales('Élida'), 'É'); assert.equal(iniciales(''), '');
  assert.equal(enLista([]), ''); assert.equal(enLista(['Bajo']), 'Bajo'); assert.equal(enLista(['Voz principal', 'Coros', 'Teclado']), 'Voz principal, Coros y Teclado');
  assert.equal(parteDeRoles(['Sonido', 'Tenor', 'Guitarra']), 'tenor'); assert.equal(parteDeRoles(['Sonido']), '');
  assert.equal(new Set(ROLES).size, ROLES.length);
});
test('turnos: lo que viene en orden, y en el historial solo lo servido', () => {
  const l = (date, status, role = 'Bajo', pid = 'a') => ({ id: date, date, items: [], team: [{ pid, role, status }] });
  const { vienen, hechos } = turnosDe([l('2027-01-10', 'yes'), l('2027-01-03', 'pending'), l('2026-12-20', 'yes', 'Tenor'), l('2026-12-13', 'no'), l('2026-12-06', 'yes'), l('2026-12-27', 'yes', 'Bajo', 'otra')], 'a', '2026-12-24');
  assert.deepEqual(vienen.map((x) => x.l.date), ['2027-01-03', '2027-01-10']);
  assert.deepEqual(hechos.map((x) => x.l.date), ['2026-12-20', '2026-12-06']);
  assert.deepEqual(porRol(hechos).map(([r, n]) => r + n).sort(), ['Bajo1', 'Tenor1']);
});
