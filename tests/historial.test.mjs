import test from 'node:test';
import assert from 'node:assert/strict';
import { tieneAcordes, usoDeCanciones, haceCuanto, buscarEnLetra } from '../js/historial.js';
import { norm } from '../js/ui.js';

// Fecha ISO a `dias` días antes de `hoy` (aritmética en UTC, sin depender de la zona horaria).
const antes = (hoy, dias) => {
  const [y, m, d] = hoy.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - dias)).toISOString().slice(0, 10);
};

test('tieneAcordes: detecta acordes reales y descarta [N.C.]', () => {
  assert.equal(tieneAcordes({ sections: [{ text: 'Sublime [G]gracia' }] }), true);
  assert.equal(tieneAcordes({ sections: [{ text: '[Sol] [Re]' }] }), true);
  assert.equal(tieneAcordes({ sections: [{ text: '[N.C.] letra' }, { text: 'solo letra' }] }), false);
  assert.equal(tieneAcordes({ sections: [{ text: 'hola [la] mundo' }] }), false, 'minúscula no es acorde');
  assert.equal(tieneAcordes({ sections: [] }), false);
  assert.equal(tieneAcordes({}), false);
});

test('usoDeCanciones: cuenta servicios, no repeticiones dentro del mismo servicio', () => {
  const setlists = [
    { date: '2026-12-06', items: [{ songId: 'a' }, { songId: 'a' }, { songId: 'b' }] },
    { date: '2026-12-13', items: [{ songId: 'a' }] },
  ];
  const uso = usoDeCanciones(setlists, '2026-12-22');
  assert.deepEqual(uso.get('a'), { veces: 2, ultima: '2026-12-13' });
  assert.deepEqual(uso.get('b'), { veces: 1, ultima: '2026-12-06' });
});

test('usoDeCanciones: ignora servicios futuros y sin fecha; ultima es la más reciente', () => {
  const setlists = [
    { date: '2026-12-27', items: [{ songId: 'a' }] }, // futuro
    { date: '', items: [{ songId: 'a' }] }, // sin fecha
    { date: undefined, items: [{ songId: 'a' }] },
    { date: '2026-12-20', items: [{ songId: 'a' }] },
    { date: '2026-12-22', items: [{ songId: 'a' }] }, // hoy sí cuenta
    { date: '2026-11-01', items: [{ songId: 'a' }] }, // más viejo, no pisa ultima
  ];
  const uso = usoDeCanciones(setlists, '2026-12-22');
  assert.deepEqual(uso.get('a'), { veces: 3, ultima: '2026-12-22' });
  assert.equal(uso.size, 1);
});

test('usoDeCanciones: lista vacía o sin items', () => {
  assert.equal(usoDeCanciones([], '2026-12-22').size, 0);
  assert.equal(usoDeCanciones([{ date: '2026-12-01' }], '2026-12-22').size, 0);
});

test('haceCuanto: hoy, ayer y días', () => {
  assert.equal(haceCuanto('2026-12-22', '2026-12-22'), 'hoy');
  assert.equal(haceCuanto('2026-12-21', '2026-12-22'), 'ayer');
  assert.equal(haceCuanto('2026-12-17', '2026-12-22'), 'hace 5 días');
  assert.equal(haceCuanto('2026-12-16', '2026-12-22'), 'hace 6 días');
});

test('haceCuanto: cruce de mes y de año nuevo', () => {
  assert.equal(haceCuanto('2026-12-31', '2027-01-01'), 'ayer');
  assert.equal(haceCuanto('2026-12-30', '2027-01-01'), 'hace 2 días');
  assert.equal(haceCuanto('2026-02-28', '2026-03-01'), 'ayer', 'febrero no bisiesto en 2026');
});

test('haceCuanto: semanas, meses y años con singular y plural', () => {
  assert.equal(haceCuanto(antes('2026-12-22', 7), '2026-12-22'), 'hace 1 semana');
  assert.equal(haceCuanto(antes('2026-12-22', 13), '2026-12-22'), 'hace 1 semana');
  assert.equal(haceCuanto(antes('2026-12-22', 14), '2026-12-22'), 'hace 2 semanas');
  assert.equal(haceCuanto(antes('2026-12-22', 21), '2026-12-22'), 'hace 3 semanas');
  assert.equal(haceCuanto(antes('2026-12-22', 29), '2026-12-22'), 'hace 4 semanas');
  assert.equal(haceCuanto(antes('2026-12-22', 30), '2026-12-22'), 'hace 1 mes');
  assert.equal(haceCuanto(antes('2026-12-22', 120), '2026-12-22'), 'hace 4 meses');
  assert.equal(haceCuanto(antes('2026-12-22', 364), '2026-12-22'), 'hace 12 meses');
  assert.equal(haceCuanto(antes('2026-12-22', 365), '2026-12-22'), 'hace 1 año');
  assert.equal(haceCuanto(antes('2026-12-22', 729), '2026-12-22'), 'hace 1 año');
  assert.equal(haceCuanto(antes('2026-12-22', 730), '2026-12-22'), 'hace 2 años');
});

test('haceCuanto: sin fecha o fecha inválida', () => {
  assert.equal(haceCuanto('', '2026-12-22'), '');
  assert.equal(haceCuanto(undefined, '2026-12-22'), '');
  assert.equal(haceCuanto('22/12/2026', '2026-12-22'), '');
  assert.equal(haceCuanto('2026-12-23', '2026-12-22'), '', 'fecha futura no tiene texto');
});

test('buscarEnLetra: encuentra frase con acordes a mitad de palabra y devuelve la línea sin acordes', () => {
  const song = { sections: [{ text: 'Sub[G]lime [C]gracia\n[D]qué dulce' }] };
  assert.equal(buscarEnLetra(song, 'sublime gracia'), 'Sublime gracia');
  assert.equal(buscarEnLetra(song, 'que dulce'), 'qué dulce');
});

test('buscarEnLetra: ignora tildes, mayúsculas y puntuación', () => {
  const song = { sections: [{ text: '[Am]¡Aleluya, aleluya!\nCanción de júbilo' }] };
  assert.equal(buscarEnLetra(song, norm('ALELUYA ALELUYA')), '¡Aleluya, aleluya!');
  assert.equal(buscarEnLetra(song, norm('cancion de jubilo')), 'Canción de júbilo');
  assert.equal(buscarEnLetra(song, norm('júbilo')), 'Canción de júbilo');
});

test('buscarEnLetra: acordes entre palabras y colapsa espacios', () => {
  const song = { sections: [{ text: 'Tu   [F]fidelidad  [Bb] es grande' }] };
  assert.equal(buscarEnLetra(song, norm('fidelidad es')), 'Tu fidelidad es grande');
});

test('buscarEnLetra: no toma líneas de solo acordes ni notas, y busca en todas las secciones', () => {
  const song = {
    sections: [
      { text: '[G] [C] [D]\n{c: no cantar esto}\nprimera estrofa' },
      { text: '[Em] coro final aquí' },
    ],
  };
  assert.equal(buscarEnLetra(song, 'no cantar'), '');
  assert.equal(buscarEnLetra(song, 'coro final'), 'coro final aquí');
  assert.equal(buscarEnLetra(song, 'primera'), 'primera estrofa');
});

test('buscarEnLetra: mínimo 3 caracteres útiles, sin coincidencia devuelve vacío', () => {
  const song = { sections: [{ text: 'Sublime gracia' }] };
  assert.equal(buscarEnLetra(song, 'su'), '');
  assert.equal(buscarEnLetra(song, 'a,'), '');
  assert.equal(buscarEnLetra(song, 'xyz'), '');
  assert.equal(buscarEnLetra({ sections: [] }, 'sublime'), '');
});

test('buscarEnLetra: toma la primera línea donde aparece', () => {
  const song = { sections: [{ text: 'Gracia hoy\nOtra gracia' }] };
  assert.equal(buscarEnLetra(song, 'gracia'), 'Gracia hoy');
});

import { vecesCantada, tonosPorVoz, rolesQueFaltan, resumen } from '../js/historial.js';
const srv = [
  { id: '1', date: '2027-01-03', items: [{ songId: 'a', key: 'G', lead: 'p1' }], team: [{ pid: 'p1', role: 'Bajo' }, { pid: 'p2', role: 'Batería' }] },
  { id: '2', date: '2027-01-10', items: [{ songId: 'a', key: 'E', lead: 'p2' }], team: [{ pid: 'p1', role: 'Bajo' }, { pid: 'p2', role: 'Batería' }] },
  { id: '3', date: '2027-01-17', items: [{ songId: 'a', key: 'F', lead: 'p1' }], team: [{ pid: 'p1', role: 'Bajo' }, { pid: 'p2', role: 'Batería', status: 'no' }] },
];
test('memoria de cada canción: veces y tono de cada voz', () => {
  assert.deepEqual(vecesCantada(srv, 'a', '2027-02-01').map((v) => v.key), ['F', 'E', 'G']);
  assert.deepEqual(tonosPorVoz(srv, 'a', '2027-02-01').map((v) => [v.pid, v.key]), [['p1', 'F'], ['p2', 'E']]);
});
test('roles que suele haber y faltan', () => {
  assert.deepEqual(rolesQueFaltan(srv, srv[2]), ['Batería']);
  assert.deepEqual(rolesQueFaltan(srv, { id: 'n', date: '2027-02-01', team: [] }), ['Bajo', 'Batería']);
});
test('resumen de los últimos 90 días', () => {
  const r = resumen(srv, [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }], [{ id: 'a', title: 'x' }, { id: 'b', title: 'y' }], 90, '2027-02-01');
  assert.equal(r.cultos, 3);
  assert.deepEqual(r.gente.map((x) => x.veces), [3, 2]);
  assert.equal(r.mas[0].veces, 3);
  assert.equal(r.nunca.length, 1);
});

import { loQueCanta } from '../js/historial.js';
test('lo que canta cada persona y en qué tono la última vez', () => {
  assert.deepEqual(loQueCanta(srv, 'p1', '2027-02-01'), [{ songId: 'a', key: 'F', veces: 2, ultima: '2027-01-17' }]);
});
