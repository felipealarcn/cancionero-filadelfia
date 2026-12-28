import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, quitarItems, blankSong, marcarParte, marcarDato, quitarSeccion, duplicarSeccion, moverSeccion } from '../js/store.js';
import { agregarVideo, quitarVideo } from '../js/videos.js';
import { agregarAudio, quitarAudio, audiosDe } from '../js/audios.js';
// Tres teléfonos con relojes distintos editan a la vez y se sincronizan en cualquier orden: al final todos deben tener lo mismo.
const real = Date.now;
const plano = (v) => (Array.isArray(v) ? v.map(plano) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined && k !== 'phone').sort().map((k) => [k, plano(v[k])])) : v);
const foto = (s) => JSON.stringify(plano([...s.setlists(), ...s.songs(), ...s.people()].sort((a, b) => a.id.localeCompare(b.id))));

function corrida(semilla, pasos = 60) {
  let x = semilla * 7919 + 1; const azar = () => (x = (x * 16807) % 2147483647) / 2147483647, n = (k) => Math.floor(azar() * k), uno = (l) => l[n(l.length)];
  let reloj = 1.8e12, num = 0; const filas = new Map(); let seq = 0;
  const base = {
    leer: (desde) => JSON.parse(JSON.stringify([...filas.values()].filter((f) => f.seq > desde).sort((a, b) => a.seq - b.seq))),
    subir: (l) => { for (const it of JSON.parse(JSON.stringify(l))) { const o = filas.get(it.tipo + it.id); if (o && it.updated_at <= o.updated_at) continue; filas.set(it.tipo + it.id, { ...it, seq: ++seq }); } },
  };
  const desfase = [0, n(3) * 4000, -n(3) * 4000], tel = desfase.map(() => new Store(new MemoryAdapter({ v: 1, songs: [], setlists: [], scores: [], people: [], settings: {}, deleted: {}, sync: { cursor: 0, sent: {}, v: 3 } })));
  const vuelo = tel.map(() => null), agregados = new Map(), quitados = new Set(), borrados = new Set(), escrito = new Map(), partes = new Set(['v', 'c', 'p']), partesFuera = new Set();
  const en = (i, f) => { reloj += 5 + n(4) * 700; Date.now = () => reloj + desfase[i]; f(tel[i]); };
  const sincroniza = (i) => en(i, (s) => { s.applyRemote(base.leer(s.cursor())); const p = s.pending(); base.subir(p); s.markSent(p); });
  en(0, (s) => { s.saveSong(blankSong({ id: 's', title: 'Santo', sections: ['v', 'c', 'p'].map((id) => ({ id, name: id, text: 'la' })) })); s.newSetlist({ id: 'l', name: 'Culto' }); ['ana', 'beto'].forEach((id) => s.savePerson({ id, name: id, roles: ['Bajo'], phone: '9' })); });
  tel.forEach((_, i) => sincroniza(i)); tel.forEach((_, i) => sincroniza(i));
  const ops = [
    (s) => { const l = uno(s.setlists()); if (!l) return; const id = `i${++num}`; l.items.push({ id, songId: 's', arrId: '', key: '', capo: null, note: '' }); agregados.set(id, l.id); s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!l?.items.length) return; const it = uno(l.items); quitados.add(it.id); quitarItems(l, (y) => y === it); s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!(l?.items.length > 1)) return; const i = n(l.items.length - 1); [l.items[i], l.items[i + 1]] = [l.items[i + 1], l.items[i]]; l.orderAt = Date.now(); s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!l?.items.length) return; const it = uno(l.items); it.key = uno(['C', 'D', 'E', 'G']); it.keyAt = Date.now(); s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!l?.items.length) return; const it = uno(l.items); if (azar() < 0.5) { it.note = `n${++num}`; it.noteAt = Date.now(); escrito.set(`n${it.id}`, it.note); } else { it.capo = ++num; it.capoAt = Date.now(); escrito.set(`c${it.id}`, it.capo); } s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!l) return; const k = uno(['name', 'time', 'notes']); l[k] = `Culto ${++num}`; marcarDato(l, k); escrito.set(l.id + k, l[k]); s.tocar(l); if (azar() < 0.7) s.saveSetlist(l); },
    (s) => { const c = s.song('s'); if (!c) return; const k = uno(['title', 'artist', 'dur']); if (k === 'dur' && c.dur && azar() < 0.4) { delete c.dur; } else c[k] = `Santo ${++num}`; marcarDato(c, k); escrito.set(`s${k}`, c[k]); s.saveSong(c); },
    (s) => { const c = s.song('s'); if (!c) return; agregarVideo(c, { parte: 'voces', vid: String(++num).padStart(11, 'x') }); s.saveSong(c); },
    (s) => { const c = s.song('s'), v = uno((c?.videos || []).filter((y) => !y.off)); if (!v) return; quitarVideo(c, v.id); s.saveSong(c); },
    ...[0, 1].map(() => (s) => { const c = s.song('s'), p = uno(c?.sections || []); if (!p) return; p.text = `[G]la ${++num}`; marcarParte(p); escrito.set(p.id, p.text); s.saveSong(c); }),
    (s) => { const c = s.song('s'); if (!c?.sections.length || azar() < 0.5) return; const i = n(c.sections.length); if (azar() < 0.5) partesFuera.add(c.sections[i].id), quitarSeccion(c, i); else { const d = duplicarSeccion(c, i); d.id && partes.add(d.id); } s.saveSong(c); },
    (s) => { const c = s.song('s'); if (c && moverSeccion(c, n(3), 1)) s.saveSong(c); },
    (s) => { if (azar() < 0.3) s.newSetlist({ id: `l${++num}`, name: 'Otro' }); },
    (s) => { const l = uno(s.setlists().filter((y) => y.id !== 'l')); if (l && azar() < 0.4) { borrados.add(l.id); s.removeSetlist(l.id); } },
  ];
  ops.push(...[0, 1].map(() => (s) => { const l = uno(s.setlists()), p = uno(s.people()); if (!l || !p) return; const st = uno(['yes', 'no', 'pending']); s.ponerTurno(l, p.id, { status: st, role: `r${++num}` }); escrito.set(`t${l.id}${p.id}`, st); }),
    (s) => { const l = uno(s.setlists()), t = uno(l?.team || []); if (!t || azar() < 0.5) return; s.quitarTurno(l, t.pid); escrito.set(`t${l.id}${t.pid}`, null); },
    (s) => { const p = uno(s.people()); if (p) s.savePerson({ ...p, name: `Ana ${++num}` }); });
  // Lo nuevo: distribución del sonido, guías de voz, tildes que se dejan así y disponibilidad.
  const audios = new Set(), sinAudio = new Set(), dejadas = new Set();
  ops.push(
    (s) => { const l = uno(s.setlists()); if (!l) return; l.programa = [...(l.programa || []).slice(0, 4), { id: `m${++num}`, que: 'Oración', tras: n(3), pid: 'ana' }]; l.programaAt = Math.max(Date.now(), (l.programaAt || 0) + 1); s.saveSetlist(l); },
    (s) => { const l = uno(s.setlists()); if (!l) return; l.sonido = [...(l.sonido || []).slice(0, 4), { id: `x${++num}`, pid: 'ana', canal: String(num) }]; l.sonidoAt = Math.max(Date.now(), (l.sonidoAt || 0) + 1); s.saveSetlist(l); },
    (s) => { const c = s.song('s'); if (!c) return; const path = `a${++num}.m4a`; agregarAudio(c, { parte: 'soprano', path }); audios.add(path); s.saveSong(c); },
    (s) => { const c = s.song('s'), a = uno(audiosDe(c)); if (!a) return; quitarAudio(c, a.id); sinAudio.add(a.path); s.saveSong(c); },
    (s) => { const c = s.song('s'); if (!c) return; const k = `a>${++num}`; dejadas.add(k); c.tildesNo = [...(c.tildesNo || []), k]; s.saveSong(c); },
    (s) => { const p = uno(s.people()); if (p) s.savePerson({ ...p, disp: { ...(p.disp || {}), [`2027-01-${10 + n(9)}`]: uno(['si', 'no']) } }); });
  for (let p = 0; p < pasos; p++) {
    const i = n(3), que = azar();
    if (que < 0.6) en(i, uno(ops));
    else if (que < 0.75) sincroniza(i);
    else if (que < 0.85) vuelo[i] = base.leer(tel[i].cursor()); // la respuesta viene en camino…
    else if (que < 0.95) { if (vuelo[i]) { const f = vuelo[i]; vuelo[i] = null; en(i, (s) => s.applyRemote(f)); } } // …y llega después de otros cambios
    else en(i, (s) => { const q = s.pending(); base.subir(q); s.markSent(q); });
  }
  for (let v = 0; v < 6; v++) tel.forEach((_, i) => sincroniza(i));
  const f = tel.map(foto), l = tel[0].setlist('l');
  const perdidas = [...agregados].filter(([id, li]) => li === 'l' && !quitados.has(id) && !l.items.some((y) => y.id === id)).map(([id]) => id);
  const c = tel[0].song('s'), hay = new Set(c.sections.map((y) => y.id));
  [...partes].filter((id) => hay.has(id) === partesFuera.has(id)).forEach((id) => perdidas.push(`parte ${id}`));
  if (c.arrangements.some((a) => a.order.some((o) => !hay.has(o.s)))) perdidas.push('orden roto');
  // Sin desfase de relojes, en cada parte queda lo último que se escribió en ella.
  if (!desfase.some(Boolean)) for (const y of c.sections) if (escrito.has(y.id) && y.text !== escrito.get(y.id)) perdidas.push(`texto de ${y.id}`);
  if (!desfase.some(Boolean)) for (const y of l.items) { if (escrito.has(`n${y.id}`) && y.note !== escrito.get(`n${y.id}`)) perdidas.push(`nota de ${y.id}`); if (escrito.has(`c${y.id}`) && y.capo !== escrito.get(`c${y.id}`)) perdidas.push(`cejilla de ${y.id}`); }
  if (!desfase.some(Boolean)) for (const [y, ks] of [[l, ['name', 'time', 'notes']], [c, ['title', 'artist', 'dur']]]) for (const k of ks) if (escrito.has(y.id + k) && y[k] !== escrito.get(y.id + k)) perdidas.push(`${k} de ${y.id}`);
  const quedan = new Set(audiosDe(c).map((a) => a.path));
  [...audios].filter((a) => quedan.has(a) === sinAudio.has(a)).forEach((a) => perdidas.push(`guía ${a}`));
  [...dejadas].filter((k) => !c.tildesNo?.includes(k)).forEach((k) => perdidas.push(`tilde dejada ${k}`));
  if (tel.slice(1).some((s) => s.people().some((y) => y.phone))) perdidas.push('se filtró un número');
  if (!desfase.some(Boolean)) for (const y of ['ana', 'beto']) if (escrito.has(`tl${y}`) && (l.team.find((t) => t.pid === y)?.status ?? null) !== escrito.get(`tl${y}`)) perdidas.push(`turno de ${y}`);
  return { iguales: f[0] === f[1] && f[1] === f[2], pend: tel.map((s) => s.pending().length), perdidas, revividas: l.items.filter((y) => quitados.has(y.id)).map((y) => y.id), f };
}

test('tres teléfonos a la vez siempre terminan iguales y sin perder canciones', () => {
  try {
    const malas = [], N = Number(process.env.AZAR) || 150;
    for (let s = 1; s <= N; s++) { const r = corrida(s); if (!r.iguales || r.pend.some(Boolean) || r.perdidas.length || r.revividas.length) malas.push({ s, iguales: r.iguales, pend: r.pend, perdidas: r.perdidas, revividas: r.revividas }); }
    assert.deepEqual(malas.slice(0, 5), [], `${malas.length} de ${N}`);
  } finally { Date.now = real; }
});
