// Roles del ministerio y a qué parte de los videos de ensayo corresponde cada uno.
export const GRUPOS = [
  ['Voz', ['Voz principal', 'Soprano', 'Contralto', 'Tenor', 'Voz grave', 'Coros']],
  ['Instrumento', ['Guitarra', 'Bajo', 'Teclado', 'Batería', 'Percusión', 'Violín', 'Flauta']],
  ['Apoyo', ['Dirección', 'Sonido', 'Proyección']],
];
export const ROLES = GRUPOS.flatMap(([, r]) => r);
const PARTE = { 'Voz principal': 'voces', Coros: 'voces', Soprano: 'soprano', Contralto: 'contralto', Tenor: 'tenor', 'Voz grave': 'vozgrave', Guitarra: 'guitarra', Bajo: 'bajo', Teclado: 'teclado', Batería: 'bateria' };
/** La parte de «Para ensayar» del primer rol que tenga una; '' si ninguno. */
export const parteDeRoles = (roles = []) => roles.map((r) => PARTE[r]).find(Boolean) || '';
/** «Guitarra y Tenor», «Voz principal, Coros y Teclado» */
export const enLista = (l = []) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
/** Iniciales para el círculo de cada persona. */
export const iniciales = (nombre = '') => nombre.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0] || '').join('').toLocaleUpperCase('es');
