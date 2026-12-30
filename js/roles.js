// Roles del ministerio y a qué parte de los videos de ensayo corresponde cada uno.
export const GRUPOS = [
  ['Voz', ['Voz principal', 'Soprano', 'Contralto', 'Tenor', 'Voz grave', 'Coros', 'Voz por definir']],
  ['Instrumento', ['Guitarra', 'Bajo', 'Teclado', 'Batería', 'Percusión', 'Violín', 'Flauta']],
  ['Apoyo', ['Dirección', 'Sonido', 'Proyección']],
];
export const ROLES = GRUPOS.flatMap(([, r]) => r);
/** Cómo se lee al elegirlo, cuando el nombre corto no basta. */
export const AL_ELEGIR = { 'Voz por definir': 'Canto, aún no sé mi voz' };
const PARTE = { 'Voz por definir': 'voces', 'Voz principal': 'voces', Coros: 'voces', Soprano: 'soprano', Contralto: 'contralto', Tenor: 'tenor', 'Voz grave': 'vozgrave', Guitarra: 'guitarra', Bajo: 'bajo', Teclado: 'teclado', Batería: 'bateria', Percusión: 'percusion', Violín: 'violin', Flauta: 'flauta' };
/** Quien solo canta no necesita acordes: se le abre la letra sola. */
export const soloCanta = (roles = []) => roles.length > 0 && roles.every((r) => GRUPOS[0][1].includes(r));
/** La parte de «Para ensayar» del primer rol que tenga una; '' si ninguno. */
export const parteDeRoles = (roles = []) => roles.map((r) => PARTE[r]).find(Boolean) || '';
/** «Guitarra y Tenor», «Voz principal, Coros y Teclado» */
export const enLista = (l = []) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
/** El nombre de pila; si dos se llaman igual, con la inicial del apellido: «Ana R.». */
export function corto(p, todos = []) {
  const [pila = '', ap = ''] = (p?.name || '').trim().split(/\s+/), llave = (s) => s.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return ap && todos.some((x) => x.id !== p.id && llave((x.name || '').trim().split(/\s+/)[0]) === llave(pila)) ? `${pila} ${[...ap][0].toLocaleUpperCase('es')}.` : pila;
}
// En un culto se puede servir en varias cosas a la vez. Van juntas en un solo texto («Guitarra + Dirección»)
// para que los teléfonos que aún no se actualizan lo sigan leyendo bien.
export const puestos = (role) => (role ? role.split(' + ') : []);
export const unirPuestos = (l = []) => l.join(' + ');
/** Iniciales para el círculo de cada persona. */
export const iniciales = (nombre = '') => nombre.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0] || '').join('').toLocaleUpperCase('es');
