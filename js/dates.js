// Fechas en hora local (toISOString usa UTC y en Chile corre el día desde ~21:00).
export const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Si la fecha ya pasó, el próximo mismo día de la semana (hoy incluido); si no, la misma. */
export function proximaIgual(iso, hoy = localISO()) {
  if (!iso || iso >= hoy) return iso || hoy;
  const h = new Date(hoy + 'T12:00:00'), dia = new Date(iso + 'T12:00:00').getDay();
  h.setDate(h.getDate() + ((dia - h.getDay() + 7) % 7));
  return localISO(h);
}
/** El próximo domingo (hoy incluido) que todavía no tiene un servicio. */
export function domingoLibre(ocupadas = [], hoy = localISO()) {
  const d = new Date(hoy + 'T12:00:00');
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  while (ocupadas.includes(localISO(d))) d.setDate(d.getDate() + 7);
  return localISO(d);
}
