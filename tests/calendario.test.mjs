import test from 'node:test';
import assert from 'node:assert/strict';
import { icsDeServicio, firmaEnsayo, ensayo } from '../js/calendario.js';

test('evento con hora, aviso el día antes y texto escapado', () => {
  const t = icsDeServicio({ id: 'x', name: 'Culto, especial', date: '2027-01-03', time: '10:30', place: 'Templo' }, { rol: 'Bajo', canciones: ['Santo'], ahora: new Date(0) });
  assert.match(t, /DTSTART:20270103T103000\r\n/);
  assert.match(t, /DTEND:20270103T123000\r\n/);
  assert.match(t, /SUMMARY:Culto\\, especial · Bajo/);
  assert.match(t, /TRIGGER:-P1D/);
  assert.ok(t.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
});
test('sin hora es de todo el día, incluso a fin de año', () => {
  const t = icsDeServicio({ id: 'x', name: 'Vigilia', date: '2027-12-31' });
  assert.match(t, /DTSTART;VALUE=DATE:20271231/);
  assert.match(t, /DTEND;VALUE=DATE:20280101/);
});
test('ensayé vale mientras no agreguen canciones', () => {
  const l = { items: [{ songId: 'a' }, { songId: 'b' }] }, t = { listo: firmaEnsayo(l) };
  assert.equal(ensayo(l, t), true);
  assert.equal(ensayo({ items: [{ songId: 'b' }] }, t), true);
  assert.equal(ensayo({ items: [...l.items, { songId: 'c' }] }, t), false);
  assert.equal(ensayo(l, {}), false);
});

test('el evento del calendario dice también lo que toca en el programa', () => {
  const t = icsDeServicio({ id: 'x', date: '2027-01-03' }, { rol: 'Bajo', partes: ['Oración', 'Ofrenda'] }).replace(/\r\n /g, '');
  assert.match(t, /En el programa: Oración\\, Ofrenda/);
});

test('el enlace a Google lleva fecha, hora, lugar y el texto sin barras de escape', async () => {
  const { enlaceGoogle, enlaceCalendario } = await import('../js/calendario.js');
  const u = new URL(enlaceGoogle({ id: 'x', name: 'Culto, especial', date: '2027-01-03', time: '10:30', place: 'Templo' }, { rol: 'Bajo', canciones: ['Santo'] }));
  assert.equal(u.searchParams.get('text'), 'Culto, especial · Bajo');
  assert.equal(u.searchParams.get('dates'), '20270103T103000/20270103T123000');
  assert.equal(u.searchParams.get('location'), 'Templo');
  assert.equal(u.searchParams.get('details'), 'Te toca: Bajo\n\nCanciones:\n1. Santo');
  assert.equal(enlaceCalendario('https://x.co', 'a', 'b'), 'https://x.co/functions/v1/calendario?s=a&p=b');
  assert.equal(enlaceCalendario('https://x.co', 'a'), 'https://x.co/functions/v1/calendario?s=a');
});

test('la función usa la misma copia del calendario que la app', async () => {
  const { readFile } = await import('node:fs/promises');
  const leer = (r) => readFile(new URL(r, import.meta.url), 'utf8');
  assert.equal(await leer('../supabase/functions/calendario/calendario.js'), await leer('../js/calendario.js'));
});
