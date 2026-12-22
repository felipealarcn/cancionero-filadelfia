import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
test('todos los módulos cargan sin errores de sintaxis ni importaciones rotas', async () => {
  assert.equal(typeof (await import('../js/index.js')).mountCancionero, 'function');
});
test('el modo sin internet guarda todos los archivos de la app', () => {
  const lista = readFileSync(new URL('sw.js', raiz), 'utf8');
  for (const d of ['js/', 'js/views/']) for (const f of readdirSync(new URL(d, raiz))) if (f.endsWith('.js')) assert.ok(lista.includes(`'${d}${f}'`), d + f);
});
