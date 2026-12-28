// Espacios: Filadelfia, Campamento… Cada uno tiene sus datos aparte en el teléfono y en la base. La cuenta es la misma.
export const CASA = 'filadelfia';
const ELEGIDO = 'cancionero.espacio', LISTA = 'cancionero.espacios', CERRADO = 'cancionero.sinacceso.';
const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const poner = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sin espacio */ } };

export const idValido = (e) => /^[a-z0-9-]{2,30}$/.test(e || '');
export const actual = () => { const e = leer(ELEGIDO); return idValido(e) ? e : CASA; };
export const elegir = (e) => poner(ELEGIDO, idValido(e) && e !== CASA ? e : null);
export const llaveDatos = (e) => (e === CASA ? 'cancionero.v1' : `cancionero.v1.${e}`);
/** Los espacios de la cuenta, como los devolvió la base: [{espacio, nombre, aprobada, activo}]. */
export const lista = () => { try { const l = JSON.parse(leer(LISTA)); return Array.isArray(l) ? l.filter((x) => idValido(x?.espacio)) : []; } catch { return []; } };
export const guardarLista = (l) => poner(LISTA, l?.length ? JSON.stringify(l) : null);
export const nombreDe = (e) => lista().find((x) => x.espacio === e)?.nombre || abiertosGuardados().find((x) => x.id === e)?.nombre || (e === CASA ? 'Filadelfia' : e.charAt(0).toUpperCase() + e.slice(1).replace(/-/g, ' '));
/** La base dijo que este teléfono no puede ver el espacio (se recuerda aunque no haya señal). */
export const sinAcceso = (e) => leer(CERRADO + e) === '1';
export const marcarAcceso = (e, puede) => poner(CERRADO + e, puede ? null : '1');
/** Saca de este teléfono los datos de un espacio eliminado. */
export const olvidarDatos = (e) => { if (e !== CASA && idValido(e)) { poner(llaveDatos(e), null); poner(CERRADO + e, null); } };
/** Con qué empiezan los enlaces de un espacio: «#» en Filadelfia, «#/e/campamento» en los otros. */
export const ancla = (e = actual()) => (e === CASA ? '#' : `#/e/${e}`);

const ABIERTOS = 'cancionero.abiertos';
/** Los que se pueden elegir en la primera pantalla: [{id, nombre, publico}]. */
export const abiertosGuardados = () => { try { const l = JSON.parse(leer(ABIERTOS)); return Array.isArray(l) ? l.filter((x) => idValido(x?.id)) : []; } catch { return []; } };
export const guardarAbiertos = (l) => poner(ABIERTOS, JSON.stringify(l));
/** En un espacio que aún no se abrió en este teléfono, que no vuelva a saludar. */
export function yaSaludado(e) {
  try {
    const d = JSON.parse(leer(llaveDatos(e))) || { v: 1, songs: [], settings: {}, sync: { cursor: 0, sent: {}, v: 3 } };
    d.settings = { ...d.settings, bienvenida: true }; poner(llaveDatos(e), JSON.stringify(d));
  } catch { /* datos dañados: los resuelve el almacén */ }
}
