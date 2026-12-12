import test from 'node:test';
import assert from 'node:assert/strict';
import { localISO } from '../js/dates.js';

test('localISO usa la fecha local aunque en UTC ya sea otro día', () => {
  assert.equal(localISO(new Date(2026, 11, 12, 23, 45)), '2026-12-12');
  assert.equal(localISO(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
});
