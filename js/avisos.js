// Avisos al teléfono: activarlos en este aparato y, si eres líder, mandarlos.
import { NUBE, pedir } from './nube.js';

const funcion = `${NUBE.url}/functions/v1/avisar`;
const json = (r) => r.json().catch(() => null).then((d) => ({ ok: r.ok, status: r.status, d }));
export const soportados = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** En el iPhone solo funcionan con la app puesta en la pantalla de inicio. */
export const faltaInstalar = () => typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);

const aBytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
const rpc = (fn, body, token) => pedir(`${NUBE.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NUBE.key, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }, 15000, json);

export async function activos() {
  if (!soportados() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(await reg?.pushManager.getSubscription());
}
/**
 * Pide permiso y apunta este teléfono a nombre de una persona.
 * Devuelve true, o por qué no: 'bloqueado', 'sinrespuesta', 'servidor', 'telefono' (con el nombre del error) o 'registro'.
 */
export async function activar(persona, token) {
  const permiso = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permiso !== 'granted') return permiso === 'denied' ? 'bloqueado' : 'sinrespuesta';
  const reg = await navigator.serviceWorker.ready;
  const k = await pedir(funcion, { headers: { apikey: NUBE.key } }, 20000, json);
  if (!k.ok || !k.d?.publica) return 'servidor';
  let sub;
  try { sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(k.d.publica) })); } catch (e) { return `telefono ${e?.name || ''}`.trim(); }
  const j = sub.toJSON();
  const r = await rpc('push_suscribir', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_persona: persona }, token);
  return r.ok && r.d === true ? true : 'registro';
}
/** Un aviso solo para este teléfono, mandado desde el servidor como los de verdad. {enviados} o {codigo}. */
export async function probar() {
  const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (!sub) return { codigo: 'falta' };
  const r = await pedir(funcion, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NUBE.key }, body: JSON.stringify({ tipo: 'prueba', endpoint: sub.endpoint }) }, 30000, json);
  return r.ok ? r.d : { codigo: r.d?.codigo || 'error' };
}
export async function desactivar() {
  if (!soportados()) return;
  const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await rpc('push_quitar', { p_endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}
/** {enviados} o {codigo}. `token` es la sesión del líder. */
export async function avisar(token, servicio, tipo) {
  const r = await pedir(funcion, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NUBE.key, Authorization: `Bearer ${token}` }, body: JSON.stringify({ servicio, tipo }) }, 40000, json);
  return r.ok ? r.d : { codigo: r.d?.codigo || 'error' };
}
