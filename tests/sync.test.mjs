import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
import { syncOnce } from '../js/sync.js';

// Base falsa con las mismas reglas que la real: gana el updated_at mayor y cada cambio toma un seq nuevo.
// Como jsonb: devuelve los campos en otro orden.
const revuelto = (v) => (Array.isArray(v) ? v.map(revuelto) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().reverse().map((k) => [k, revuelto(v[k])])) : v);
function fakeApi() {
  const rows = new Map();
  let seq = 0;
  return {
    rows,
    leer: async (desde) => structuredClone([...rows.values()].filter((r) => r.seq > desde).sort((a, b) => a.seq - b.seq).map(revuelto)),
    subir: async (items) => {
      for (const it of items) {
        const k = `${it.tipo}:${it.id}`;
        if (rows.has(k) && it.updated_at <= rows.get(k).updated_at) continue;
        rows.set(k, structuredClone({ ...it, seq: ++seq }));
      }
    },
  };
}
const phone = async () => { const s = new Store(new MemoryAdapter()); await s.ready; return s; };

test('lo creado en un teléfono llega al otro, sin números ni ejemplos', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'Una' }));
  a.saveSong(blankSong({ title: 'Demo', tags: ['ejemplo'] }));
  a.savePerson({ name: 'Ana', phone: '+00 TEL-SECRETO' });
  a.newSetlist({ name: 'Culto', items: [{ songId: song.id }], team: [{ pid: 'x' }] });
  await syncOnce(a, api);
  await syncOnce(b, api);
  assert.deepEqual(b.songs().map((s) => s.title), ['Una']);
  assert.deepEqual(b.setlists()[0].team, []);
  assert.deepEqual(b.people().map((p) => [p.name, p.phone]), [['Ana', undefined]]);
  assert.ok(!JSON.stringify([...api.rows.values()]).includes('TEL-SECRETO'));
  assert.equal(a.pending().length, 0);
  assert.equal(b.pending().length, 0);
});

test('editar gana aunque el otro reloj vaya adelantado, y conserva el equipo local', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const l = a.newSetlist({ name: 'Culto', updatedAt: Date.now() + 60000 });
  await syncOnce(a, api);
  await syncOnce(b, api);
  b.setlist(l.id).team = [{ pid: 'p1' }];
  b.saveSetlist({ ...b.setlist(l.id), name: 'Culto 2' });
  await syncOnce(b, api);
  await syncOnce(a, api);
  assert.equal(a.setlist(l.id).name, 'Culto 2');
  assert.equal(b.setlist(l.id).team.length, 1);
});

test('borrar se propaga y no revive; importar un respaldo lo recupera', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'Una' }));
  const backup = structuredClone(a.exportAll());
  await syncOnce(a, api);
  await syncOnce(b, api);
  b.removeSong(song.id);
  await syncOnce(b, api);
  await syncOnce(a, api);
  assert.equal(a.songs().length, 0);
  await syncOnce(b, api);
  assert.equal(b.songs().length, 0);
  a.importBundle(backup);
  await syncOnce(a, api);
  await syncOnce(b, api);
  assert.deepEqual(b.songs().map((s) => s.title), ['Una']);
});

test('sin bajar (editando) la versión vieja no pisa a la nueva y luego se pone al día', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'v1' }));
  await syncOnce(a, api);
  await syncOnce(b, api);
  a.saveSong({ ...a.song(song.id), title: 'vieja', updatedAt: a.song(song.id).updatedAt });
  b.saveSong({ ...b.song(song.id), title: 'nueva', updatedAt: Date.now() + 5000 });
  await syncOnce(b, api);
  await syncOnce(a, api, { pull: false });
  await syncOnce(a, api);
  assert.equal(a.song(song.id).title, 'nueva');
});

test('vaciar un teléfono no borra la base', async () => {
  const api = fakeApi(), a = await phone();
  a.saveSong(blankSong({ title: 'Una' }));
  await syncOnce(a, api);
  a.clearAll();
  await syncOnce(a, api);
  assert.equal(a.songs().length, 1);
});

// ---- Cambios simultáneos (22/12/2026)
const { agregarVideo, videosDe } = await import('../js/videos.js');
async function dos() {
  const api = fakeApi(), a = await phone(), b = await phone();
  const s1 = a.saveSong(blankSong({ title: 'Una' })), s2 = a.saveSong(blankSong({ title: 'Dos' }));
  a.newSetlist({ id: 'L', name: 'Culto', items: [{ id: 'i1', songId: s1.id, key: '', arrId: '' }, { id: 'i2', songId: s2.id, key: '', arrId: '' }] });
  await syncOnce(a, api); await syncOnce(b, api);
  return { api, a, b, id: s1.id };
}
const rondas = async (api, ...t) => { for (let i = 0; i < 3; i++) for (const x of t) await syncOnce(x, api); };

test('dos personas agregan video a la misma canción: quedan los dos en ambos teléfonos', async () => {
  const { api, a, b, id } = await dos();
  const sa = a.song(id), sb = b.song(id);
  agregarVideo(sa, { parte: 'bajo', vid: 'jNQXAC9IVRw' }); a.saveSong(sa);
  agregarVideo(sb, { parte: 'voces', vid: 'aqz-KE-bpKQ' }); b.saveSong(sb);
  await rondas(api, a, b);
  for (const t of [a, b]) assert.deepEqual(videosDe(t.song(id)).map((v) => v.parte).sort(), ['bajo', 'voces']);
  assert.equal(a.pending().length + b.pending().length, 0);
});
test('un teléfono que sube sin haber bajado antes no borra el video del otro', async () => {
  const { api, a, b, id } = await dos();
  const sa = a.song(id); agregarVideo(sa, { parte: 'bajo', vid: 'jNQXAC9IVRw' }); a.saveSong(sa); await syncOnce(a, api);
  const sb = b.song(id); sb.title = 'Una (editada)'; await new Promise((r) => setTimeout(r, 3)); b.saveSong(sb); await syncOnce(b, api, { pull: false });
  await rondas(api, a, b);
  for (const t of [a, b]) { assert.equal(t.song(id).title, 'Una (editada)'); assert.equal(videosDe(t.song(id)).length, 1); }
});
test('dos tonos cambiados a la vez en canciones distintas se conservan', async () => {
  const { api, a, b } = await dos();
  const la = a.setlist('L'), lb = b.setlist('L');
  la.items[0].key = 'A'; la.items[0].keyAt = 10; a.saveSetlist(la);
  lb.items[1].key = 'E'; lb.items[1].keyAt = 11; b.saveSetlist(lb);
  await rondas(api, a, b);
  for (const t of [a, b]) assert.deepEqual(t.setlist('L').items.map((i) => i.key), ['A', 'E']);
});
test('lo que está en pantalla sigue siendo el mismo objeto y se avisa qué llegó', async () => {
  const { api, a, b } = await dos();
  const lb = b.setlist('L'), it = lb.items[0]; let llego;
  b.onRemote((k) => { llego = [...k]; });
  const la = a.setlist('L'); la.items[0].key = 'A'; la.items[0].keyAt = 5; a.saveSetlist(la);
  await rondas(api, a, b);
  assert.equal(b.setlist('L'), lb); assert.equal(lb.items[0], it); assert.equal(it.key, 'A');
  assert.deepEqual(llego, ['setlist:L']);
});
test('si alguien empieza a escribir mientras llega la respuesta, no se aplica ni se salta', async () => {
  const { api, a, b, id } = await dos();
  const s = a.song(id); s.title = 'Nueva'; a.saveSong(s); await syncOnce(a, api);
  await syncOnce(b, api, { canApply: () => false });
  assert.equal(b.song(id).title, 'Una');
  await syncOnce(b, api); assert.equal(b.song(id).title, 'Nueva');
});
test('el aviso sale solo después de subir algo', async () => {
  const { api, a, id } = await dos(); let n = 0; const onPushed = () => n++;
  await syncOnce(a, api, { onPushed }); assert.equal(n, 0);
  a.saveSong(a.song(id)); await syncOnce(a, api, { onPushed }); assert.equal(n, 1);
  a.saveSong(a.song(id)); await assert.rejects(syncOnce(a, { ...api, subir: async () => { throw new Error('x'); } }, { onPushed })); assert.equal(n, 1);
});

test('los teléfonos se quedan quietos: después de juntar no siguen reenviando', async () => {
  const { api, a, b, id } = await dos();
  agregarVideo(a.song(id), { parte: 'bajo', vid: 'jNQXAC9IVRw' }); a.saveSong(a.song(id));
  agregarVideo(b.song(id), { parte: 'voces', vid: 'aqz-KE-bpKQ' }); b.saveSong(b.song(id));
  await rondas(api, a, b);
  let subidas = 0; const espia = { ...api, subir: (x) => { subidas++; return api.subir(x); } };
  let avisos = 0; a.onRemote(() => avisos++); b.onRemote(() => avisos++);
  await rondas(espia, a, b);
  assert.equal(subidas, 0); assert.equal(avisos, 0);
});

// ---- Segunda revisión (22/12/2026)
test('borrar una canción no se lleva lo que otro agregó al mismo servicio', async () => {
  const { api, a, b, id } = await dos();
  const n = b.saveSong(blankSong({ title: 'Tres' }));
  const lb = b.setlist('L'); lb.items.push({ id: 'i3', songId: n.id, key: '' }); b.saveSetlist(lb); await syncOnce(b, api);
  await new Promise((r) => setTimeout(r, 3)); a.removeSong(id);
  await rondas(api, a, b);
  for (const t of [a, b]) assert.deepEqual(t.setlist('L').items.map((x) => x.id).sort(), ['i2', 'i3']);
  assert.equal(a.pending().length + b.pending().length, 0);
});
test('dos agregan a la vez y uno quita: queda lo agregado y no reaparece lo quitado', async () => {
  const { quitarItems } = await import('../js/store.js');
  const { api, a, b } = await dos();
  const la = a.setlist('L'), lb = b.setlist('L'), s = la.items[0].songId;
  la.items.push({ id: 'na', songId: s, key: '' }); a.saveSetlist(la);
  quitarItems(lb, (x) => x.id === 'i1'); lb.items.push({ id: 'nb', songId: s, key: '' }); b.saveSetlist(lb);
  await rondas(api, a, b);
  for (const t of [a, b]) assert.deepEqual(t.setlist('L').items.map((x) => x.id).sort(), ['i2', 'na', 'nb']);
});
test('importar algo más nuevo conserva el equipo y los videos de aquí', async () => {
  const { a, id } = await dos();
  a.setlist('L').team = [{ pid: 'p1', status: 'yes' }]; agregarVideo(a.song(id), { parte: 'bajo', vid: 'jNQXAC9IVRw' });
  const b = JSON.parse(JSON.stringify({ kind: 'cancionero', songs: [{ ...a.song(id), videos: [], updatedAt: Date.now() + 9999 }], setlists: [{ ...a.setlist('L'), team: [], updatedAt: Date.now() + 9999 }] }));
  a.importBundle(b);
  assert.equal(a.setlist('L').team.length, 1); assert.equal(videosDe(a.song(id)).length, 1);
});
test('un respaldo incompleto se completa en vez de romper la app', async () => {
  const s = await phone(); const { knowsKey, resolveArr } = await import('../js/store.js');
  s.importBundle({ kind: 'cancionero', songs: [{ id: 'o', title: 'Vieja' }, null, { id: 'x' }], setlists: [{ id: 'z' }] });
  knowsKey(s.song('o')); assert.ok(resolveArr(s.song('o'))); assert.equal(s.songs().length, 1); assert.equal(s.pending().length, 2);
  s.removeSong('o');
});

test('ordenar en un teléfono y editar en otro: se conserva el orden y el nombre', async () => {
  const { api, a, b } = await dos();
  const lb = b.setlist('L'); lb.items.reverse(); lb.orderAt = Date.now(); b.saveSetlist(lb);
  await new Promise((r) => setTimeout(r, 3)); const la = a.setlist('L'); la.name = 'Otro'; a.saveSetlist(la);
  await rondas(api, a, b);
  for (const t of [a, b]) { assert.equal(t.setlist('L').name, 'Otro'); assert.deepEqual(t.setlist('L').items.map((x) => x.id), ['i2', 'i1']); }
});
test('restaurar un respaldo devuelve la canción a su servicio, también en el otro teléfono', async () => {
  const { api, a, b, id } = await dos();
  const r = JSON.parse(JSON.stringify(a.exportAll())); a.removeSong(id); await rondas(api, a, b);
  assert.equal(b.setlist('L').items.length, 1);
  a.importBundle(r); await rondas(api, a, b);
  for (const t of [a, b]) assert.equal(t.setlist('L').items[0].songId, id);
});
test('tres teléfonos haciendo de todo en cualquier orden terminan iguales y se quedan quietos', async () => {
  const { quitarItems } = await import('../js/store.js');
  for (let semilla = 1; semilla <= (+process.env.SEMILLAS || 60); semilla++) {
    let x = semilla * 7919; const azar = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; };
    const { api, a, b, id } = await dos(); const c = await phone(); await syncOnce(c, api);
    const T = [a, b, c]; let n = 0;
    for (let p = 0; p < 25; p++) {
      const t = T[azar(3)], l = t.setlist('L'), que = azar(7);
      if (que === 0) l.items.push({ id: `n${semilla}-${n++}`, songId: id, key: '', arrId: '' });
      else if (que === 1 && l.items.length) { const q = l.items[azar(l.items.length)]; quitarItems(l, (y) => y === q); }
      else if (que === 2) { l.items.reverse(); l.orderAt = Date.now() + p; }
      else if (que === 3 && l.items.length) { const q = l.items[azar(l.items.length)]; q.key = 'ABCDE'[azar(5)]; q.keyAt = Date.now() + p; }
      else if (que === 4) l.name = `N${p}`;
      else { await syncOnce(t, api, { pull: azar(3) > 0 }); continue; }
      t.saveSetlist(l);
    }
    for (let i = 0; i < 6; i++) for (const t of T) await syncOnce(t, api);
    const ver = (t) => { const { team, ...l } = t.setlist('L'); return revuelto(l); };
    assert.deepEqual(ver(b), ver(a), `semilla ${semilla}`); assert.deepEqual(ver(c), ver(a), `semilla ${semilla}`);
    assert.equal(T.reduce((s, t) => s + t.pending().length, 0), 0, `semilla ${semilla}`);
  }
});

test('importar un archivo con partes sin id conserva la letra', async () => {
  const t = await phone();
  t.importBundle({ kind: 'cancionero', songs: [{ id: 'sinid', title: 'X', sections: [{ name: 'Verso', text: '[G]hola' }] }] });
  const s = t.song('sinid'); assert.equal(s.sections[0].text, '[G]hola'); assert.ok(s.sections[0].id);
});

test('restaurar un respaldo devuelve el equipo de un servicio que ya bajó de la base', async () => {
  const { a } = await dos();
  const l = a.setlist('L'); l.team = [{ personId: 'p', role: 'Bajo', status: 'yes' }]; a.saveSetlist(l);
  const r = JSON.parse(JSON.stringify(a.exportAll())); a.setlist('L').team = [];
  a.importBundle(r); assert.equal(a.setlist('L').team[0].status, 'yes');
});
