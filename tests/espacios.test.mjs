import test from 'node:test';
import assert from 'node:assert/strict';
import { remoto } from '../js/nube.js';
import { ancla, llaveDatos, idValido } from '../js/espacio.js';
import { crearCuenta } from '../js/cuenta.js';

const conFetch = async (status, cuerpo, fn) => {
  const antes = globalThis.fetch, pedidos = [];
  globalThis.fetch = async (url, o) => { pedidos.push({ url, h: o.headers, body: o.body && JSON.parse(o.body) }); return { ok: status < 300, status, json: async () => cuerpo }; };
  try { await fn(); } finally { globalThis.fetch = antes; }
  return pedidos;
};
const cfg = { url: 'http://x', key: 'k' };

test('Filadelfia se pide como siempre; otro espacio va con su nombre y con la sesión', async () => {
  const p = await conFetch(200, [], async () => {
    await remoto(cfg).leer(3);
    await remoto(cfg, { espacio: 'campamento', token: async () => 't1' }).leer(0);
  });
  assert.deepEqual(p[0].body, { p_desde: 3 });
  assert.equal(p[0].h.Authorization, undefined);
  assert.deepEqual(p[1].body, { p_desde: 0, p_espacio: 'campamento' });
  assert.equal(p[1].h.Authorization, 'Bearer t1');
});

test('sin permiso se distingue de estar sin señal', async () => {
  await conFetch(401, {}, () => assert.rejects(remoto(cfg).leer(0), (e) => e.sinAcceso === true));
  await conFetch(500, {}, () => assert.rejects(remoto(cfg).leer(0), (e) => !e.sinAcceso));
});

test('las cuentas preguntan por su espacio', async () => {
  const guardado = { getItem: () => JSON.stringify({ token: 't', renovar: 'r', vence: Date.now() + 9e6, correo: 'a@b.cl' }), setItem() {}, removeItem() {} };
  const p = await conFetch(200, null, async () => {
    await crearCuenta({ cfg, guardado }).mia();
    await crearCuenta({ cfg, guardado, espacio: 'campamento' }).mia();
    await crearCuenta({ cfg, guardado, espacio: 'campamento' }).porAceptar();
  });
  assert.deepEqual(p.map((x) => x.body), [{}, { p_espacio: 'campamento' }, { p_espacio: 'campamento' }]);
});

test('cada espacio guarda aparte y tiene sus enlaces', () => {
  assert.equal(llaveDatos('filadelfia'), 'cancionero.v1');
  assert.equal(llaveDatos('campamento'), 'cancionero.v1.campamento');
  assert.equal(ancla('filadelfia'), '#');
  assert.equal(ancla('campamento'), '#/e/campamento');
  assert.ok(!idValido('../x') && !idValido('A') && idValido('retiro-2027'));
});
