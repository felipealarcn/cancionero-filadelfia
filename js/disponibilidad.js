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

/** Primero quienes pueden, después quienes no han dicho, al final quienes no pueden. */
export const porDisponibilidad = (gente, fecha) => [...gente].sort((a, b) => peso(a, fecha) - peso(b, fecha));
const peso = (p, f) => ({ si: 0, no: 2 })[puede(p, f)] ?? 1;
