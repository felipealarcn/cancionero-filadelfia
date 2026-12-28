// Cada nombre que un módulo importa de otro tiene que estar exportado: si no, la app queda en blanco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../js');
const archivos = [raiz, `${raiz}/views`].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
const exporta = (f) => {
  const s = readFileSync(f, 'utf8');
  const nombres = new Set([...s.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/gm)].map((m) => m[1]));
  for (const m of s.matchAll(/^export\s*\{([^}]*)\}/gm)) m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach((x) => nombres.add(x));
  // «export const A = 1, B = 2;»
  for (const m of s.matchAll(/^export\s+const\s+(.*)$/gm)) for (const n of m[1].matchAll(/(?:^|,\s*)([\w$]+)\s*=(?!>)/g)) nombres.add(n[1]);
  return nombres;
};

test('todo lo importado existe', () => {
  const faltan = [];
  for (const f of archivos) for (const m of readFileSync(f, 'utf8').matchAll(/^import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm)) {
    const destino = resolve(dirname(f), m[2]), hay = exporta(destino);
    for (const n of m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!hay.has(n)) faltan.push(`${f.slice(raiz.length + 1)}: ${n} ← ${m[2]}`);
  }
  assert.deepEqual(faltan, []);
});
