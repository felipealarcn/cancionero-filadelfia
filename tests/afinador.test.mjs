import test from 'node:test';
import assert from 'node:assert/strict';
import { frecuencia, notaDe, CUERDAS, INSTRUMENTOS, normalizarAjustes, cuerdasDe, cuerdaCercana, centsEntre,
  mediana, estabilizador, detectorAfinada, consejo, seguidor, histeresis } from '../js/afinador.js';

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

// ---- Señales realistas: cuerda pulsada, zumbido y voz ----
const SR = 48000, N = 4096, SALTO = 2880;
const GUITARRA = cuerdasDe('guitarra', 'estandar');
/** Suma a x una cuerda pulsada con inarmonicidad B; el parcial 1 queda en f0. */
function pulsar(x, f0, B, amp, t0, tau = 2) {
  for (let n = 1; n <= 12; n++) {
    const f = n * f0 * Math.sqrt((1 + B * n * n) / (1 + B)), a = (amp * Math.abs(Math.sin(Math.PI * n * 0.18))) / n / Math.sin(Math.PI * 0.18);
    for (let i = Math.floor(t0 * SR); i < x.length; i++) {
      const t = i / SR - t0;
      x[i] += a * Math.min(1, t / 0.004) * Math.exp((-t * (1 + 0.25 * (n - 1))) / tau) * Math.sin(2 * Math.PI * f * t + n);
    }
  }
}
const conRuido = (x, r = 0.003) => { for (let i = 0; i < x.length; i++) x[i] += azar() * r; return x; };
function escuchar(x, lista, manual = null) {
  const seguir = seguidor(), salida = [];
  for (let e = N; e <= x.length; e += SALTO) salida.push(seguir(x.subarray(e - N, e), SR, lista, e / 48, manual));
  return salida;
}

test('E4 con E2 resonando al 30 %: gana la cuerda con ataque', () => {
  const x = new Float32Array(SR * 2);
  pulsar(x, GUITARRA[0].hz, 2e-4, 0.045, 0, 4);
  pulsar(x, GUITARRA[5].hz, 2e-4, 0.15, 0.3);
  const oido = escuchar(conRuido(x), GUITARRA).slice(5).filter((o) => o.f);
  assert.ok(oido.filter((o) => o.i === 5).length > oido.length * 0.85);
  assert.ok(!oido.some((o) => o.i === 0 && o.fresca), 'E2 no puede ganar la ✓');
});

test('A2 con B=3e-4: sesgo < 2 cents', () => {
  const x = new Float32Array(SR);
  pulsar(x, 110, 3e-4, 0.15, 0);
  conRuido(x);
  const f = frecuencia(x.subarray(9600, 9600 + N), SR);
  assert.ok(Math.abs(cents(f, 110)) < 2, `${cents(f, 110)}`);
});

test('zumbido sin ataque no es una nota; G1 pulsada sí', () => {
  const zumbido = conRuido(Float32Array.from({ length: SR }, (_, i) => 0.012 * Math.sin((2 * Math.PI * 50 * i) / SR) + 0.005 * Math.sin((2 * Math.PI * 100 * i) / SR)), 0.001);
  const bajo = cuerdasDe('bajo', 'cuatro');
  for (const lista of [bajo, []]) assert.ok(escuchar(zumbido, lista).every((o) => !o.f));
  const x = new Float32Array(SR);
  pulsar(x, bajo[3].hz, 2e-4, 0.15, 0.2);
  assert.ok(escuchar(conRuido(x), bajo).filter((o) => o.i === 3).length > 8);
});

test('voz con vibrato en cromático y cambio de tono sin ataque', () => {
  let fase = 0;
  const voz = Float32Array.from({ length: SR }, (_, i) => {
    fase += (2 * Math.PI * 220 * 2 ** ((30 * Math.sin((2 * Math.PI * 5.5 * i) / SR)) / 1200)) / SR;
    return 0.1 * Math.sin(fase) + 0.05 * Math.sin(2 * fase);
  });
  assert.ok(escuchar(voz, []).every((o) => Math.abs(cents(o.f, 220)) < 40));
  const tono = Float32Array.from({ length: SR * 2 }, (_, i) => 0.2 * Math.sin((2 * Math.PI * (i < SR ? 110 : 146.83) * i) / SR));
  const oido = escuchar(tono, GUITARRA);
  assert.equal(oido.at(-1).i, 2);
  assert.ok(oido.at(-1).fresca);
});

test('histéresis: entra en ±3 y sale en ±6', () => {
  const h = histeresis();
  assert.deepEqual([4, 2, 5, -5.9, 7, 4].map((c) => h(1, c)), [false, true, true, true, false, false]);
});

test('cada cuerda suena afinada en todos los instrumentos, y la pulsada se apaga sola', async () => {
  const { sonidoDe, frecuencia: f0, INSTRUMENTOS: I, cuerdasDe: cs, centsEntre: ce } = await import('../js/afinador.js');
  for (const sr of [44100, 48000]) for (const k of Object.keys(I)) for (const a of Object.keys(I[k].afinaciones)) for (const c of cs(k, a, 442)) {
    const y = sonidoDe(k, c.hz, sr);
    for (const s of [0.3, 1.5]) {
      const cents = ce(f0(y.slice(s * sr, s * sr + 8192), sr, { cerca: c.hz }), c.hz);
      assert.ok(Math.abs(cents) < 1.5, `${k} ${c.hz.toFixed(1)} Hz a los ${s} s: ${cents.toFixed(2)} cents`);
    }
    const rms = (d, h) => Math.sqrt(y.slice(d * sr, h * sr).reduce((t, v) => t + v * v, 0) / ((h - d) * sr));
    assert.ok(y.every((v) => Math.abs(v) <= 0.91));
    const fin = y.length / sr;
    assert.ok(rms(0.05, 0.3) > 0.05 && rms(fin - 1, fin - 0.5) < rms(0.05, 0.3) * (k === 'violin' ? 2 : 0.5), `${k} ${c.hz}: ${rms(0.05, 0.3)} ${rms(fin - 1, fin - 0.5)}`);
  }
});
