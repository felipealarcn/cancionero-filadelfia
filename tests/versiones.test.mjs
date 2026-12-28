import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conVersion, letraDe } from '../js/versiones.js';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
import { syncOnce } from '../js/sync.js';

const tel = async () => { const s = new Store(new MemoryAdapter()); await s.ready; return s; };
const base = () => {
  const rows = new Map(); let seq = 0;
  return {
    leer: async (desde) => structuredClone([...rows.values()].filter((r) => r.seq > desde).sort((a, b) => a.seq - b.seq)),
    subir: async (items) => { for (const it of items) { const k = `${it.tipo}:${it.id}`; if (rows.has(k) && it.updated_at <= rows.get(k).updated_at) continue; rows.set(k, structuredClone({ ...it, seq: ++seq })); } },
  };
};
const cancion = (text) => { const s = blankSong({ title: 'Una', sections: [{ id: 'v1', name: 'Verso', text }] }); s.arrangements[0].order = [{ s: 'v1', note: '' }]; return s; };

test('guarda hasta tres versiones distintas y nunca una sin letra', () => {
  let l = conVersion([], { sections: [{ name: 'V', text: '  ' }] });
  assert.equal(l.length, 0);
  ['a', 'b', 'b', 'c', 'd'].forEach((t, i) => { l = conVersion(l, cancion(t), i * 3600000); });
  assert.deepEqual(l.map((v) => v.sections[0].text), ['d', 'c', 'b']);
});

test('lo que otro cambió se puede recuperar, y la recuperación llega a los dos', async () => {
  const api = base(), a = await tel(), b = await tel();
  const s = a.saveSong(cancion('[G]buena'));
  await syncOnce(a, api); await syncOnce(b, api);
  await new Promise((r) => setTimeout(r, 5));
  const sb = b.song(s.id); sb.sections[0].text = 'desarmada'; sb.sections[0].at = Date.now(); b.saveSong(sb);
  await syncOnce(b, api); await syncOnce(a, api);
  assert.equal(a.song(s.id).sections[0].text, 'desarmada');
  assert.equal(a.versiones(s.id)[0].sections[0].text, '[G]buena', 'quedó guardado cómo estaba');
  await new Promise((r) => setTimeout(r, 5));
  assert.ok(a.recuperarVersion(s.id, 0));
  for (let i = 0; i < 3; i++) { await syncOnce(a, api); await syncOnce(b, api); }
  for (const t of [a, b]) {
    const x = t.song(s.id);
    assert.deepEqual(x.sections.map((p) => p.text), ['[G]buena'], 'no reaparece lo desarmado');
    assert.deepEqual(x.arrangements[0].order.map((o) => o.s), x.sections.map((p) => p.id));
  }
  assert.equal(a.versiones(s.id)[0].sections[0].text, 'desarmada', 'y se puede volver atrás');
  assert.equal(letraDe(a.song(s.id)), letraDe(b.song(s.id)));
});

test('mientras alguien escribe se conserva cómo estaba antes, no los pasos intermedios', () => {
  let l = conVersion([], cancion('la buena'), 0);
  ['l', 'le', 'let', 'letr'].forEach((t, i) => { l = conVersion(l, cancion(t), 1000 * (i + 1)); });
  assert.deepEqual(l.map((v) => v.sections[0].text), ['la buena']);
  assert.equal(conVersion(l, cancion('letr'), 5000, { siempre: true }).length, 2);
});

test('las versiones anteriores viajan con la canción y dicen quién la cambió', async () => {
  const api = base(), a = await tel(), b = await tel(), c = await tel();
  const s = a.saveSong(cancion('[G]original'));
  await syncOnce(a, api); await syncOnce(b, api);
  await new Promise((r) => setTimeout(r, 5));
  b.setSetting('yo', 'ana');
  const sb = b.song(s.id), previo = structuredClone(sb);
  sb.sections[0].text = '[G]corregida'; sb.sections[0].at = Date.now(); b.guardarAntes(sb, previo); b.saveSong(sb);
  await syncOnce(b, api); await syncOnce(c, api);
  const v = c.anteriores(s.id);
  assert.equal(v[0].sections[0].text, '[G]original'); assert.equal(v[0].p, 'ana');
});
