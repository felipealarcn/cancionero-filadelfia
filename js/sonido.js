// Púlpito y mesa de sonido de un servicio: dónde va cada uno y en qué canal se conecta. Funciones puras.
import { uid } from './chordpro.js';
import { puestos, unirPuestos } from './roles.js';

// Como se ve desde las bancas.
export const LUGARES = [['ai', 'Atrás izquierda'], ['ac', 'Atrás al centro'], ['ad', 'Atrás derecha'], ['di', 'Adelante izquierda'], ['dc', 'Adelante al centro'], ['dd', 'Adelante derecha']];
export const CONEXIONES = ['Micrófono y cable', 'Micrófono inalámbrico', 'Cable del instrumento', 'Caja directa', 'Sin conexión'];
export const nombreLugar = (id) => LUGARES.find((x) => x[0] === id)?.[1] || '';

const esVoz = (r) => /voz|coro|soprano|contralto|tenor|bar[ií]tono|bajo \(voz\)|direcci/i.test(r || '');
const sinCanal = (r) => /proyecci|sonido|transmisi|c[aá]mara/i.test(r || '');

/** Una primera propuesta a partir del equipo convocado: las voces adelante, los instrumentos atrás. */
export function desdeEquipo(l, persona, convocado = () => true) {
  // Quien canta y además toca ocupa dos canales: uno para su voz y otro para cada instrumento.
  const van = (l.team || []).filter(convocado).filter((t) => t.status !== 'no' && persona(t.pid)).flatMap((t) => {
    const todo = puestos(t.role), con = todo.filter((r) => !sinCanal(r));
    if (!con.length) return todo.length ? [] : [{ pid: t.pid, role: '' }];
    const voces = con.filter(esVoz);
    return [...(voces.length ? [{ pid: t.pid, role: unirPuestos(voces) }] : []), ...con.filter((r) => !esVoz(r)).map((role) => ({ pid: t.pid, role }))];
  });
  van.sort((a, b) => esVoz(b.role) - esVoz(a.role));
  const usados = { v: 0, i: 0 }, delante = ['dc', 'di', 'dd'], atras = ['ac', 'ai', 'ad'];
  return van.map((t, i) => {
    const voz = esVoz(t.role);
    return { id: uid(), pid: t.pid, nombre: '', que: voz ? 'Micrófono y cable' : /bater/i.test(t.role) ? 'Micrófono y cable' : 'Cable del instrumento', detalle: t.role || '', canal: String(i + 1), lugar: voz ? delante[usados.v++ % 3] : atras[usados.i++ % 3] };
  });
}

/** El último servicio anterior (o cercano) que ya tiene su distribución. */
export const anterior = (setlists, l) => setlists.filter((x) => x.id !== l.id && x.sonido?.length && x.date <= (l.date || '9999')).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
export const copiarDe = (otro) => otro.sonido.map((x) => ({ ...x, id: uid() }));

/** Quienes tienen canal pero no van: avisaron que no en este servicio, o marcaron que no pueden ese día. */
export function noVan(l, persona) {
  return [...new Set((l.sonido || []).map((x) => x.pid).filter(Boolean))].filter((pid) => {
    const t = (l.team || []).find((y) => y.pid === pid);
    return t?.status === 'no' || (t?.status !== 'yes' && persona(pid)?.disp?.[l.date] === 'no');
  });
}

const num = (c) => (/^\d+/.test(c || '') ? parseInt(c, 10) : 999);
export const porCanal = (lista) => [...(lista || [])].sort((a, b) => num(a.canal) - num(b.canal) || String(a.canal).localeCompare(String(b.canal)));
/** Canales usados dos veces: un aviso antes de llegar al templo. */
export function repetidos(lista) {
  const v = new Map(); for (const x of lista || []) { const c = String(x.canal || '').trim(); if (c) v.set(c, (v.get(c) || 0) + 1); }
  return [...v].filter(([, n]) => n > 1).map(([c]) => c);
}

export function texto(l, quien) {
  return [`*${l.name || 'Servicio'}* · sonido y púlpito`, '', ...porCanal(l.sonido).map((x) => `Canal ${x.canal || '?'}: ${[quien(x), x.detalle, x.que, nombreLugar(x.lugar).toLowerCase()].filter(Boolean).join(' · ')}`)].join('\n');
}
