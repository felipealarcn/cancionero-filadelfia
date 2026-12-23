import test from 'node:test';
import assert from 'node:assert/strict';
import { frecuencia, notaDe, CUERDAS, INSTRUMENTOS, normalizarAjustes, cuerdasDe, cuerdaCercana, centsEntre,
  mediana, estabilizador, detectorAfinada, consejo } from '../js/afinador.js';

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

test('ajustes guardados raros caen a los valores por defecto', () => {
  const def = { instrumento: 'guitarra', afinacion: 'estandar', la: 440 };
  for (const raro of [undefined, null, 5, 'x', {}, { instrumento: 'toString', afinacion: 'constructor', la: '432' }]) {
    assert.deepEqual(normalizarAjustes(raro), def);
  }
  assert.deepEqual(normalizarAjustes({ instrumento: 'bajo', afinacion: 'dropd', la: 999 }), { instrumento: 'bajo', afinacion: 'cuatro', la: 450 });
  assert.equal(normalizarAjustes({ la: 1 }).la, 430);
});

test('afinaciones: cuerdas, calibración y detección', () => {
  assert.equal(cuerdasDe('guitarra', 'dropd')[0].octava, 2);
  assert.ok(Math.abs(cuerdasDe('bajo', 'cinco')[0].hz - 30.87) < 0.01);
  assert.ok(Math.abs(cuerdasDe('violin', 'estandar', 432)[2].hz - 432) < 1e-9);
  assert.equal(cuerdaCercana(112, cuerdasDe('guitarra', 'estandar')), 1);
  assert.equal(cuerdaCercana(100, []), -1);
  for (const sr of [44100, 48000]) for (const [i, x] of Object.entries(INSTRUMENTOS)) for (const a of Object.keys(x.afinaciones)) {
    for (const la of [430, 450]) for (const c of cuerdasDe(i, a, la)) {
      assert.ok(Math.abs(centsEntre(frecuencia(onda(c.hz, sr, TIMBRES.rico), sr), c.hz)) < 3, `${i} ${a} ${c.hz}`);
    }
  }
});

test('estabilizador: descarta saltos de octava aislados y acepta cambios sostenidos', () => {
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 2, 3]), 2.5);
  const s = estabilizador();
  let t = 0;
  const leer = (f) => s(f, (t += 60));
  for (let i = 0; i < 5; i++) leer(110);
  assert.equal(leer(220), 110);
  assert.equal(leer(55), 110);
  assert.equal(leer(110), 110);
  assert.equal(leer(146.8), 110);
  assert.equal(leer(146.8), 146.8); // otra cuerda: basta repetirla
  for (let i = 0; i < 3; i++) assert.equal(leer(293.6), 146.8);
  assert.equal(leer(293.6), 293.6); // octava sostenida
  assert.equal(s(82, t + 1000), 82); // tras una pausa empieza de nuevo
});

test('afinada solo si se mantiene 0,7 s, y textos de ayuda', () => {
  const d = detectorAfinada();
  for (let t = 0; t < 700; t += 60) assert.equal(d(0, 2, t), false);
  assert.equal(d(0, -3, 720), true);
  assert.equal(d(0, 8, 780), false);
  assert.equal(d(0, 0, 840), false);
  assert.equal(d(1, 0, 1600), false); // otra cuerda reinicia
  assert.equal(d(1, 0, 2400), false); // un hueco sin lecturas también
  assert.equal(consejo(-10), 'Aprieta la cuerda');
  assert.equal(consejo(10), 'Suelta la cuerda');
  assert.equal(consejo(-3), 'Afinada');
});
