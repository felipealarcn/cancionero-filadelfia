// Un servicio como evento de calendario (.ics), con aviso el día antes. Sin zona horaria: es la hora del teléfono.
const esc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const dos = (n) => String(n).padStart(2, '0');
const local = (d) => `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}T${dos(d.getHours())}${dos(d.getMinutes())}00`;
/** Las líneas de un .ics no pasan de 75 octetos: se parten y siguen con un espacio. */
const partir = (l) => {
  const out = []; let actual = '', n = 0;
  for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { out.push(actual); actual = ' '; n = 1; } actual += c; n += b; }
  return [...out, actual].join('\r\n');
};

export function icsDeServicio(l, { rol = '', partes = [], canciones = [], enlace = '', ahora = new Date() } = {}) {
  const [y, m, d] = l.date.split('-').map(Number), hora = /^(\d{1,2}):(\d{2})/.exec(l.time || '');
  let cuando;
  if (hora) {
    const ini = new Date(y, m - 1, d, +hora[1], +hora[2]);
    cuando = [`DTSTART:${local(ini)}`, `DTEND:${local(new Date(ini.getTime() + 2 * 3600000))}`];
  } else {
    const fin = new Date(y, m - 1, d + 1);
    cuando = [`DTSTART;VALUE=DATE:${y}${dos(m)}${dos(d)}`, `DTEND;VALUE=DATE:${fin.getFullYear()}${dos(fin.getMonth() + 1)}${dos(fin.getDate())}`];
  }
  const titulo = [l.name || 'Servicio', rol].filter(Boolean).join(' · ');
  const nota = [rol && `Te toca: ${rol}`, partes.length && `En el programa: ${partes.join(', ')}`, canciones.length && `Canciones:\n${canciones.map((c, i) => `${i + 1}. ${c}`).join('\n')}`, l.notes, enlace].filter(Boolean).join('\n\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Filadelfia//Alabanza//ES', 'BEGIN:VEVENT', `UID:${l.id}@alabanza-filadelfia`,
    `DTSTAMP:${ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`, ...cuando, `SUMMARY:${esc(titulo)}`, l.place && `LOCATION:${esc(l.place)}`, nota && `DESCRIPTION:${esc(nota)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(titulo)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).map(partir).join('\r\n') + '\r\n';
}

/** ¿La marca «ya ensayé» cubre las canciones que hay ahora? Si agregan una, hay que ensayar de nuevo. */
export const firmaEnsayo = (l) => [...new Set((l.items || []).map((i) => i.songId))].sort().join(' ');
export const ensayo = (l, t) => { if (!t?.listo || !l.items?.length) return false; const hechas = new Set(t.listo.split(' ')); return l.items.every((i) => hechas.has(i.songId)); };

/** La dirección que abre el evento en el calendario del teléfono (la arma la función «calendario»). */
export const enlaceCalendario = (base, servicio, persona) => `${base}/functions/v1/calendario?s=${encodeURIComponent(servicio)}${persona ? `&p=${encodeURIComponent(persona)}` : ''}`;

/** La página de Google Calendar con el evento ya escrito: ahí se elige en cuál calendario queda. */
export function enlaceGoogle(l, { rol = '', partes = [], canciones = [], enlace = '' } = {}) {
  const ics = icsDeServicio(l, { rol, partes, canciones, enlace }).replace(/\r\n /g, '');
  const dato = (k) => (new RegExp(`^${k}[^:\r\n]*:(.*)$`, 'm').exec(ics)?.[1] || '').replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: dato('SUMMARY'), dates: `${dato('DTSTART')}/${dato('DTEND')}`, details: dato('DESCRIPTION'), location: dato('LOCATION') });
  return `https://calendar.google.com/calendar/render?${q}`;
}
