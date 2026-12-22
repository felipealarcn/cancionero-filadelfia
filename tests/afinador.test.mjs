import test from 'node:test';
import assert from 'node:assert/strict';
import { frecuencia, notaDe, CUERDAS } from '../js/afinador.js';

let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;
const onda = (hz, sr, armonicos, ruido = 0.01, n = 4096) => Float32Array.from({ length: n }, (_, i) =>
  armonicos.reduce((s, a, k) => s + a * Math.sin((2 * Math.PI * hz * (k + 1) * i) / sr + k), 0) * 0.3 + azar() * ruido);
const cents = (a, b) => 1200 * Math.log2(a / b);
const TIMBRES = { seno: [1], rico: [1, 0.6, 0.4, 0.2], debil: [0.15, 1, 0.6, 0.3], muyDebil: [0.1, 0.5, 1, 0.4] };
const NOTAS = [...CUERDAS.guitarra, ...CUERDAS.bajo].map((c) => c.hz).concat(30.868, 440, 880, 1046.5);

for (const sr of [44100, 48000]) {
  test(`cuerdas y armónicos a ${sr} Hz: error < 3 cents`, () => {
    let peor = 0;
    for (const base of NOTAS) for (const [nombre, t] of Object.entries(TIMBRES)) for (const des of [-30, 0, 17]) {
      const hz = base * 2 ** (des / 1200), f = frecuencia(onda(hz, sr, t), sr);
      const e = f ? Math.abs(cents(f, hz)) : Infinity;
      assert.ok(e < 3, `${nombre} ${hz.toFixed(2)} Hz -> ${f.toFixed(2)}`);
      peor = Math.max(peor, e);
    }
    console.log(`peor error a ${sr}: ${peor.toFixed(2)} cents`);
  });
  test(`silencio y ruido a ${sr} Hz -> 0`, () => {
    assert.equal(frecuencia(new Float32Array(4096), sr), 0);
    assert.equal(frecuencia(onda(110, sr, [0.001], 0.0005), sr), 0);
    for (let i = 0; i < 100; i++) assert.equal(frecuencia(onda(0, sr, [], 0.5), sr), 0);
  });
}

test('notaDe y CUERDAS', () => {
  assert.deepEqual(notaDe(440), { semi: 9, octava: 4, cents: 0 });
  assert.deepEqual(notaDe(261.6256), { semi: 0, octava: 4, cents: 0 });
  assert.equal(notaDe(432, 432).cents, 0);
  assert.ok(Math.abs(CUERDAS.guitarra[0].hz - 82.41) < 0.01);
  assert.ok(Math.abs(CUERDAS.bajo[0].hz - 41.2) < 0.01);
});

test('costo por análisis', () => {
  const buf = onda(41.2, 48000, TIMBRES.rico);
  for (let i = 0; i < 20; i++) frecuencia(buf, 48000);
  const t = performance.now();
  for (let i = 0; i < 100; i++) frecuencia(buf, 48000);
  const ms = (performance.now() - t) / 100;
  console.log(`${ms.toFixed(2)} ms por análisis`);
  assert.ok(ms < 8);
});
