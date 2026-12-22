// Duración de una canción: segundos <-> "4:30".
export const durTexto = (s) => (s > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');

/** Segundos; 0 si está vacío; null si no se entiende. "4" son 4 minutos y "430" es 4:30 (teclado numérico sin ":"). */
export function leerDur(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return 0;
  const m = /^(\d{1,2})(?:[:.,' ](\d{1,2}))?$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m) return null;
  const min = +m[1], seg = +(m[2] || 0), total = min * 60 + seg;
  return seg < 60 && total >= 20 && total <= 3600 ? total : null;
}
