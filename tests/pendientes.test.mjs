import test from 'node:test';
import assert from 'node:assert/strict';
import { pendientes } from '../js/pendientes.js';

const datos = { hoy: '2027-01-01', dia: (d) => d.slice(8), sinAcordes: 8, conTildes: 1, scores: [], people: [{ id: 'a', roles: ['Violín'] }],
  songs: [{ id: 's', title: 'Santo' }], setlists: [{ id: 'l', date: '2027-01-03', team: [{ pid: 'a', role: 'Violín', status: 'yes' }], items: [{ songId: 's' }] }] };
const ids = (c, d = datos) => pendientes(c, d).map((x) => x.id);

test('cada líder de área ve lo suyo y el del ministerio todo', () => {
  assert.deepEqual(ids('ministerio'), ['sonido', 'programa', 'partituras', 'guias', 'acordes', 'tildes']);
  assert.deepEqual(ids('multimedia'), ['sonido', 'programa', 'tildes']);
  assert.deepEqual(ids('musicos'), ['partituras', 'acordes']);
  assert.deepEqual(ids('voces'), ['guias', 'tildes']);
  assert.deepEqual(ids(''), []);
  assert.equal(pendientes('musicos', datos)[1].titulo, '8 canciones sin acordes');
  assert.match(pendientes('voces', datos)[0].titulo, /^1 canción/);
});

test('lo hecho desaparece, y sin un próximo culto quedan solo las canciones', () => {
  const hecho = { ...datos, sinAcordes: 0, conTildes: 0, scores: [{ songId: 's', instrument: 'Violín' }], songs: [{ id: 's', audios: [{ id: 'x', parte: 'voces', path: 'a.m4a' }] }],
    setlists: [{ ...datos.setlists[0], sonido: [{}], programa: [{ id: '1' }] }] };
  assert.deepEqual(ids('ministerio', hecho), []);
  assert.deepEqual(ids('ministerio', { ...datos, setlists: [] }), ['acordes', 'tildes']);
});
