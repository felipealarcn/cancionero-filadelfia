import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCuenta } from '../js/cuenta.js';
import { publica } from '../js/store.js';

const cfg = { url: 'https://x', key: 'k' };
const caja = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
/** responder(ruta, body, token) → [estado, datos] */
const red = (responder) => { const vistos = []; globalThis.fetch = async (u, o) => { const ruta = u.replace(cfg.url, ''); vistos.push(ruta); const [status, d] = await responder(ruta, JSON.parse(o.body), o.headers.Authorization); return { ok: status < 300, status, json: async () => d }; }; return vistos; };
const ses = (n) => [200, { access_token: 't' + n, refresh_token: 'r' + n, expires_in: 3600, user: { email: 'a@b.cl' } }];

test('una persona sale solo con nombre y roles, aunque la ficha traiga un número', () => {
  assert.deepEqual(publica('person', { id: 'a', name: 'Ana', roles: ['Bajo'], phone: '9', wa: true, correo: 'x', updatedAt: 1 }), { id: 'a', name: 'Ana', roles: ['Bajo'], updatedAt: 1 });
});
test('entrar guarda la sesión pero nunca la contraseña', async () => {
  const g = caja(), c = crearCuenta({ cfg, guardado: g }); red(() => ses(1));
  await c.entrar(' A@B.cl ', 'secreta99'); assert.equal(c.sesion().correo, 'a@b.cl');
  assert.ok(![...g.m.values()].join().includes('secreta99')); assert.equal(crearCuenta({ cfg, guardado: g }).sesion().correo, 'a@b.cl');
  c.salir(); assert.equal(c.sesion(), null); assert.equal(g.m.size, 0);
});
test('con la sesión vencida se renueva una sola vez aunque haya varios pedidos', async () => {
  let t = 0; const c = crearCuenta({ cfg, guardado: caja(), ahora: () => t }); red(() => ses(1)); await c.entrar('a@b.cl', 'x'); t = 3600e3;
  const v = red((r, b, tok) => (r.includes('refresh') ? ses(2) : [200, tok])); assert.deepEqual(await Promise.all([c.mia(), c.numeros('s')]), ['Bearer t2', 'Bearer t2']);
  assert.equal(v.filter((r) => r.includes('refresh')).length, 1);
});
test('si la sesión ya no vale se cierra; si solo falla la red, se conserva', async () => {
  let t = 0; const c = crearCuenta({ cfg, guardado: caja(), ahora: () => t }); red(() => ses(1)); await c.entrar('a@b.cl', 'x'); t = 3600e3;
  red(() => [503, null]); await assert.rejects(c.mia(), { codigo: 'red' }); assert.ok(c.sesion());
  red(() => [400, {}]); await assert.rejects(c.mia(), { codigo: 'sesion' }); assert.equal(c.sesion(), null);
});
test('un 401 que se repite no da vueltas sin fin', async () => {
  const c = crearCuenta({ cfg, guardado: caja() }); red(() => ses(1)); await c.entrar('a@b.cl', 'x');
  const v = red((r) => (r.includes('refresh') ? ses(2) : [401, null])); await assert.rejects(c.mia()); assert.equal(v.length, 3);
});
test('sesión guardada dañada no rompe la app', () => { const g = caja(); g.setItem('cancionero.cuenta', '{malo'); assert.equal(crearCuenta({ cfg, guardado: g }).sesion(), null); });
test('cambiar la contraseña usa la sesión y avisa si no vale', async () => {
  const c = crearCuenta({ cfg, guardado: caja() }); red(() => ses(1)); await c.entrar('a@b.cl', 'x');
  let v = red(() => [200, {}]); await c.cambiarClave('otraclave9'); assert.deepEqual(v, ['/auth/v1/user']);
  red(() => [422, {}]); await assert.rejects(c.cambiarClave('12345678'), { codigo: 'clave' });
  red(() => [422, { error_code: 'same_password' }]); await assert.rejects(c.cambiarClave('otraclave9'), { codigo: 'igual' });
  red(() => [403, {}]); await assert.rejects(c.cambiarClave('12345678'), { codigo: 'sesion' });
});
