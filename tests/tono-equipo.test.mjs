// El tono del equipo: el del próximo culto que lleva la canción.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tonoDelProximo } from '../js/historial.js';
const l = (id, date, key, time = '10:00') => ({ id, date, time, items: [{ id: id + 'i', songId: 's', key }] });

test('toma el primer culto que viene con tono puesto', () => {
  const r = tonoDelProximo([l('pasado', '2026-12-20', 'A'), l('lejos', '2027-01-11', 'E'), l('cerca', '2027-01-04', 'G')], 's', '2026-12-28');
  assert.equal(r.item.key, 'G'); assert.equal(r.l.id, 'cerca');
});
test('el mismo día, el de más temprano; sin tono puesto no cuenta', () => {
  assert.equal(tonoDelProximo([l('tarde', '2027-01-04', 'D', '18:00'), l('manana', '2027-01-04', 'G')], 's', '2026-12-28').item.key, 'G');
  assert.equal(tonoDelProximo([l('a', '2027-01-04', undefined)], 's', '2026-12-28'), null);
});
