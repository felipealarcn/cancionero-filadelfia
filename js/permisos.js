// Quién puede eliminar y corregir fichas ajenas: solo los líderes y el administrador. La base lo exige (supabase/solo-lideres-borran.sql);
// aquí se recuerda para no ofrecer lo que no se puede, también sin señal.
import { cargoDe } from './cuenta.js';

export function crearPermisos({ cuenta, espacio = 'filadelfia', bloqueado = () => false, guardado = globalThis.localStorage }) {
  const llave = `cancionero.manda.${espacio}`;
  let sabe = ''; // el correo de la cuenta que manda
  try { sabe = guardado?.getItem(llave) || ''; } catch { /* sin espacio */ }
  const anotar = (v) => { sabe = v; try { if (v) guardado?.setItem(llave, v); else guardado?.removeItem(llave); } catch { /* dura mientras esté abierta */ } };
  return {
    /** Sin cuentas (app anfitriona) o a la vista de cualquiera (espacio público, sin sesión) no hay a quién preguntarle. */
    manda: () => (!cuenta ? true : cuenta.sesion() ? !!sabe && sabe === cuenta.sesion().correo : !bloqueado()),
    /** Pregunta de nuevo. Devuelve si cambió. */
    async preguntar() {
      const correo = cuenta?.sesion()?.correo; if (!correo) return false;
      const antes = sabe, m = await cuenta.mia(), si = !!cargoDe(m) || !!(await cuenta.soyAdmin?.());
      if (cuenta.sesion()?.correo !== correo) return false; // salió mientras tanto
      anotar(si ? correo : ''); return antes !== sabe;
    },
    olvidar: () => anotar(''),
  };
}
