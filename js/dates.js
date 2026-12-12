// Fechas en hora local (toISOString usa UTC y en Chile corre el día desde ~21:00).
export const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
