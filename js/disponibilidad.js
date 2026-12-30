import { puestos } from './roles.js';
// Qué domingos puede cada uno. Se guarda en la ficha, solo «sí» o «no»: nunca motivos.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dia = (s) => new Date(s + 'T12:00:00');

/** Las fechas por marcar: los domingos de las próximas semanas y los días con culto que no sean domingo. */
export function fechasPorMarcar(hoy, setlists = [], semanas = 8) {
  const d = dia(hoy); d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  const s = new Set();
  for (let i = 0; i < semanas; i++) { s.add(iso(d)); d.setDate(d.getDate() + 7); }
  const hasta = iso(d);
  for (const l of setlists) if (l.date >= hoy && l.date < hasta) s.add(l.date);
  return [...s].sort();
}

/** Cuántas semanas marcar para dejar completo el semestre (junio o diciembre): siempre al menos tres meses. */
export function semanasDelSemestre(hoy) {
  const d = dia(hoy); d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  const minimo = new Date(d); minimo.setDate(minimo.getDate() + 12 * 7);
  const fin = new Date(minimo.getFullYear(), minimo.getMonth() < 6 ? 6 : 12, 0, 12); // último día de junio o de diciembre
  return Math.floor(Math.round((fin - d) / 864e5) / 7) + 1;
}
export const fechasDelSemestre = (hoy, setlists) => fechasPorMarcar(hoy, setlists, semanasDelSemestre(hoy));

/** Las fechas agrupadas por mes: [['2027-01', [fechas]]]. */
export function porMes(fechas) {
  const m = new Map();
  for (const f of fechas) { const k = f.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(f); }
  return [...m];
}

/** «Puedo todo el mes»: marca las que faltan, sin cambiar lo que ya se dijo. */
export const marcarLibres = (disp, fechas, hoy) => fechas.reduce((d, f) => (d[f] ? d : marcar(d, f, 'si', hoy)), { ...(disp || {}) });

export const puede = (p, fecha) => p?.disp?.[fecha] || '';

/** La disponibilidad nueva de una persona: tocar lo mismo otra vez lo deja sin responder. Lo pasado se olvida. */
export function marcar(disp, fecha, valor, hoy) {
  const r = Object.fromEntries(Object.entries(disp || {}).filter(([k]) => k >= hoy).sort().slice(0, 100));
  if (r[fecha] === valor) delete r[fecha]; else r[fecha] = valor;
  return r;
}

/**
 * Lo que se marca en el calendario vale también para los cultos de ese día: «No puedo» saca del equipo a quien ya iba,
 * y arrepentirse lo devuelve sin confirmar. Devuelve qué cambió y cómo deshacerlo.
 */
export function calzarTurnos(store, pid, fecha, antes, ahora) {
  const hechos = [];
  for (const l of store.setlists().filter((x) => x.date === fecha)) {
    const t = store.turno(l, pid); if (!t) continue;
    const previo = { role: t.role || '', status: t.status || 'pending' };
    if (ahora === 'no' && previo.status !== 'no') store.ponerTurno(l, pid, { status: 'no' });
    else if (antes === 'no' && ahora !== 'no' && previo.status === 'no') { if (previo.role) store.ponerTurno(l, pid, { status: 'pending' }); else store.quitarTurno(l, pid); }
    else continue;
    hechos.push({ l: l.id, ...previo });
  }
  return { hechos, deshacer: () => hechos.forEach(({ l, role, status }) => { const s = store.setlist(l); if (s) store.ponerTurno(s, pid, { role, status }); }) };
}

/**
 * Responder «Sí, voy» o «No puedo» deja dicho ese día en «¿Qué domingos puedes?». Con dos cultos el mismo día,
 * un «No puedo» a uno no dice nada del otro. Devuelve cómo deshacerlo.
 */
export function marcarRespuesta(store, pid, l, status, hoy) {
  const p = store.person(pid), valor = { yes: 'si', no: 'no' }[status];
  const nada = () => {};
  if (!p || !valor || !l.date || l.date < hoy) return nada;
  if (valor === 'no' && store.setlists().some((x) => x.id !== l.id && x.date === l.date && store.turno(x, pid) && store.turno(x, pid).status !== 'no')) return nada;
  const antes = puede(p, l.date);
  if (antes === valor) return nada;
  store.savePerson({ ...p, disp: marcar(p.disp, l.date, valor, hoy) });
  return () => {
    const q = store.person(pid); if (!q) return;
    const d = { ...q.disp }; if (antes) d[l.date] = antes; else delete d[l.date];
    store.savePerson({ ...q, disp: d });
  };
}

/** Los puestos que casi siempre van (en la mitad o más de los últimos 6 cultos) y que nadie de los que pueden cubre. */
export function sinCubrir(servicios, pueden, fecha) {
  const antes = servicios.filter((l) => l.date && l.date < fecha && l.team?.some((t) => t.role)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  if (antes.length < 2 || !pueden.length) return [];
  const n = new Map();
  for (const l of antes) for (const r of new Set(l.team.filter((t) => t.status !== 'no').flatMap((t) => puestos(t.role)))) n.set(r, (n.get(r) || 0) + 1);
  const hay = new Set(pueden.flatMap((p) => p.roles || []));
  return [...n].filter(([r, c]) => c * 2 >= antes.length && !hay.has(r)).sort((a, b) => b[1] - a[1]).map(([r]) => r);
}

/** Quienes no han dicho nada de ninguna de esas fechas. */
export const sinResponder = (gente, fechas) => gente.filter((p) => !fechas.some((f) => puede(p, f)));

/** Primero quienes pueden, después quienes no han dicho, al final quienes no pueden. */
export const porDisponibilidad = (gente, fecha) => [...gente].sort((a, b) => peso(a, fecha) - peso(b, fecha));
const peso = (p, f) => ({ si: 0, no: 2 })[puede(p, f)] ?? 1;
