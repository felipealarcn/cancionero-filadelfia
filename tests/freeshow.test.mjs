import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { letraPx, partirLinea, diapositivas, proyecto, archivo, LARGO } from '../js/freeshow.js';

const song = { title: 'Ángeles cantando están', sections: [{ id: 'v', name: 'Verso', text: '[G]Ángeles cantando están tan dulcísima canción\n[C]las montañas su eco dan' }, { id: 'c', name: 'Coro', text: '[D]Gloria\n[G D]\n{c: suave}' }] };
const arr = { order: [{ s: 'v' }, { s: 'c' }] };

test('las líneas largas se parten y ninguna queda muy larga', () => {
  const r = partirLinea('Ángeles cantando están tan dulcísima canción');
  assert.ok(r.length >= 2 && r.every((x) => x.length <= LARGO));
  assert.equal(r.join(' '), 'Ángeles cantando están tan dulcísima canción');
});
test('2 líneas por diapositiva, sin acordes ni notas, asterisco solo al final', () => {
  const d = diapositivas(song, arr);
  assert.ok(d.every((x) => x.lineas.length <= 2));
  const todo = d.flatMap((x) => x.lineas).join('\n');
  assert.doesNotMatch(todo, /\[|suave/);
  assert.equal(todo.split('*').length, 2); assert.ok(todo.endsWith('Gloria *'));
});
test('el proyecto lleva las canciones en orden y el zip se abre', () => {
  const p = proyecto('Culto', [{ song, arr }, { song: { ...song, title: 'Santo' }, arr }], 1000);
  assert.deepEqual(p.project.shows.map((s) => p.shows[s.id].name), ['Ángeles cantando están', 'Santo']);
  const f = join(mkdtempSync(join(tmpdir(), 'fs-')), 'a.project'); writeFileSync(f, archivo('Culto', [{ song, arr }]));
  const data = JSON.parse(execFileSync('unzip', ['-p', f, 'data.json']).toString());
  assert.equal(data.project.name, 'Culto');
  execFileSync('unzip', ['-t', f]);
});
test('la letra solo se achica en las líneas largas', () => { assert.equal(letraPx(['Noche de paz']), 170); assert.equal(letraPx(['Ángeles cantando están']), 154); });

test('una intro solo con acordes no deja barras ni guiones en las pantallas', () => {
  const sec = (text) => diapositivas({ title: 't', sections: [{ id: 'a', name: 'x', text }] }).map((d) => d.lineas);
  assert.deepEqual(sec('[G] | [C] | [D] |\n[G]  -  [C]\n(x2)\n3x'), []);
  assert.deepEqual(sec('[C]Santo | [D]santo\nx2'), [['Santo santo *']]);
});

test('los momentos del programa van como una diapositiva con su nombre, sin asterisco', () => {
  const p = proyecto('Culto', [{ momento: 'Lectura bíblica', detalle: 'Salmo 100' }, { song, arr }], 1000);
  const [m, c] = p.project.shows.map((x) => p.shows[x.id]);
  assert.equal(m.name, 'Lectura bíblica');
  const texto = JSON.stringify(m.slides);
  assert.equal(Object.keys(m.slides).length, 1);
  assert.ok(texto.includes('Salmo 100') && !texto.includes(' *'));
  assert.ok(JSON.stringify(c.slides).includes(' *'));
});
