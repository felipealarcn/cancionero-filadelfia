// La cuenta: correo y contraseña. Solo hace falta para los números de WhatsApp; el resto de la app anda sin ella.
// La sesión se guarda aparte de los datos: no sale en el respaldo ni se comparte.
import { NUBE, pedir } from './nube.js';

const TEXTOS = { correo: 'Revisa el correo', clave: 'La contraseña es muy corta o muy fácil de adivinar', existe: 'No se pudo crear. Si ya tienes cuenta, entra con tu contraseña', espera: 'Hay muchos intentos. Prueba en un minuto', cerrado: 'No se está recibiendo gente nueva aquí', datos: 'El correo o la contraseña no son correctos', sesion: 'Vuelve a entrar a tu cuenta', red: 'No hay buena señal. Prueba de nuevo', igual: 'Es la misma contraseña que ya tenías' };
export const AREAS = { ministerio: 'Líder del ministerio', multimedia: 'Líder de multimedia', musicos: 'Líder de músicos', voces: 'Líder de voces' };
/** El cargo de una cuenta (lo que devuelve mi_cuenta), o ''. */
/** Fuera de Filadelfia no hay líderes de área: solo quien lidera esa actividad. */
export const nombreCargo = (area, espacio, nombre) => (espacio === 'filadelfia' ? AREAS[area] : area ? `Líder de ${nombre}` : undefined);
export const cargoDe = (m) => (!m?.aprobada ? '' : m.lider ? 'ministerio' : m.area || '');

export const textoDeError = (e) => TEXTOS[e?.codigo] || TEXTOS.red;
const falla = (codigo) => Object.assign(new Error(codigo), { codigo });

export function crearCuenta({ cfg = NUBE, guardado = localStorage, llave = 'cancionero.cuenta', ahora = () => Date.now(), espacio = 'filadelfia' } = {}) {
  let s = null, renovando = null;
  const de = (e = espacio) => (e === 'filadelfia' ? {} : { p_espacio: e }); // la base supone Filadelfia
  try { s = JSON.parse(guardado.getItem(llave)); if (!s?.renovar) s = null; } catch { s = null; }
  const guardar = (v) => { s = v; try { v ? guardado.setItem(llave, JSON.stringify(v)) : guardado.removeItem(llave); } catch { /* sin espacio: dura mientras la app esté abierta */ } };
  const post = (ruta, body, token) => pedir(cfg.url + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.key, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }, 15000,
    async (r) => ({ ok: r.ok, status: r.status, d: await r.json().catch(() => null) }));
  const tomar = (d) => guardar({ token: d.access_token, renovar: d.refresh_token, vence: ahora() + (d.expires_in || 3600) * 1000, correo: d.user?.email || s?.correo || '' });

  /** Una sola renovación a la vez: la llave para renovar sirve una vez. */
  function renovar() {
    renovando ||= (async () => {
      const antes = s, r = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: antes.renovar });
      if (s !== antes) return; // salió o entró con otra mientras tanto
      if (r.ok) tomar(r.d); else if (r.status >= 400 && r.status < 500 && r.status !== 429) { guardar(null); throw falla('sesion'); } else throw falla('red');
    })().finally(() => { renovando = null; });
    return renovando;
  }
  async function rpc(fn, body = {}, reintento = false) {
    if (!s) throw falla('sesion');
    if (s.vence - ahora() < 60000) await renovar();
    if (!s) throw falla('sesion');
    const r = await post(`/rest/v1/rpc/${fn}`, body, s.token);
    if (r.status === 401 && !reintento) { await renovar(); return rpc(fn, body, true); }
    if (!r.ok) throw falla(r.d?.message === 'no recibe' ? 'cerrado' : 'red');
    return r.d;
  }
  async function entrar(correo, clave) {
    const r = await post('/auth/v1/token?grant_type=password', { email: correo.trim().toLowerCase(), password: clave });
    if (!r.ok) throw falla(r.status === 429 ? 'espera' : r.status < 500 ? 'datos' : 'red');
    tomar(r.d);
  }
  return {
    sesion: () => (s ? { correo: s.correo } : null),
    entrar,
    async crear(correo, clave) {
      const r = await post('/functions/v1/crear-cuenta', { correo, clave });
      if (!r.ok) throw falla(r.d?.codigo in TEXTOS ? r.d.codigo : 'red');
      await entrar(correo, clave);
    },
    async cambiarClave(clave) {
      if (!s) throw falla('sesion');
      if (s.vence - ahora() < 60000) await renovar();
      if (!s) throw falla('sesion');
      const r = await pedir(cfg.url + '/auth/v1/user', { method: 'PUT', headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: `Bearer ${s.token}` }, body: JSON.stringify({ password: clave }) }, 15000, async (x) => ({ ok: x.ok, status: x.status, d: await x.json?.().catch(() => null) }));
      if (!r.ok) throw falla(r.d?.error_code === 'same_password' ? 'igual' : r.status === 422 ? 'clave' : r.status === 429 ? 'espera' : r.status < 500 ? 'sesion' : 'red'); // Supabase puede pedir haber entrado hace poco
    },
    salir() { const t = s?.token; guardar(null); if (t) post('/auth/v1/logout?scope=local', {}, t).catch(() => {}); },
    mia: (otro) => rpc('mi_cuenta', de(otro)),
    guardar: (persona, numero) => rpc('guardar_cuenta', { p_persona: persona, p_numero: numero, ...de() }),
    /** Pedir entrar a un espacio que todavía no se puede ver. */
    pedir: (persona, nombre, roles, numero) => rpc('pedir_entrar', { p_espacio: espacio, p_persona: persona, p_nombre: nombre, p_roles: roles, p_numero: numero }),
    espacios: () => rpc('mis_espacios'),
    soyAdmin: () => rpc('admin_soy'),
    copiarCanciones: (ids, destino) => rpc('cancionero_copiar_canciones', { p_ids: ids, p_destino: destino }),
    adminEspacios: () => rpc('admin_espacios'),
    adminGuardar: (x) => rpc('admin_guardar_espacio', { p_id: x.id, p_nombre: x.nombre, p_abierto: x.abierto, p_recibe: x.recibe, p_publico: x.publico, p_abre: x.abre || null, p_cierra: x.cierra || null }),
    adminBorrar: (id) => rpc('admin_borrar_espacio', { p_id: id }),
    numeros: (servicio) => rpc('numeros_servicio', { p_servicio: servicio }),
    numeroDe: (persona) => rpc('numero_persona', { p_persona: persona, ...de() }),
    anotarNumero: (persona, numero) => rpc('anotar_numero', { p_persona: persona, p_numero: numero, ...de() }),
    porAceptar: () => rpc('cuentas_por_aceptar', de()),
    responder: (cuenta, si) => rpc('responder_cuenta', { p_cuenta: cuenta, p_si: si, ...de() }),
    equipo: () => rpc('cuentas_equipo', de()),
    quitar: (cuenta) => rpc('quitar_cuenta', { p_cuenta: cuenta, ...de() }),
    nombrar: (cuenta, area) => rpc('nombrar_lider', { p_cuenta: cuenta, p_area: area, ...de() }),
    /** Los espacios que se pueden elegir antes de tener cuenta. */
    async abiertos() {
      const r = await post('/rest/v1/rpc/espacios_abiertos', {});
      if (!r.ok || !Array.isArray(r.d)) throw falla('red');
      return r.d;
    },
    /** Quién lidera cada cosa: lo puede ver cualquiera del equipo. */
    async lideres() {
      if (s && s.vence - ahora() < 60000) await renovar();
      const r = await post('/rest/v1/rpc/lideres', de(), s?.token);
      if (!r.ok || !Array.isArray(r.d)) throw falla('red');
      return r.d;
    },
    /** La sesión vigente, para pedirle algo a una función del servidor. */
    async token() {
      if (!s) throw falla('sesion');
      if (s.vence - ahora() < 60000) await renovar();
      if (!s) throw falla('sesion');
      return s.token;
    },
    async borrar() { await rpc('borrar_cuenta'); guardar(null); },
    borrarFicha: () => rpc('borrar_mi_ficha', de()),
    /** Solo el administrador: deja una contraseña nueva a quien olvidó la suya. */
    async claveProvisoria(id) {
      if (s && s.vence - ahora() < 60000) await renovar();
      if (!s) throw falla('sesion');
      const r = await post('/functions/v1/clave-provisoria', { cuenta: id }, s.token);
      if (!r.ok || !r.d?.clave) throw falla(r.status === 403 ? 'sesion' : 'red');
      return r.d.clave;
    },
  };
}
