import { puestos } from './roles.js';
// Archivos de las partituras: se guardan en el teléfono (Cache API) para verlas sin internet.
export const CACHE_PARTITURAS = 'cancionero-partituras';
export const INSTRUMENTOS = ['Violín', 'Piano', 'Guitarra', 'Bajo', 'Flauta', 'Voz', 'Otro'];
export const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
export const MAX_BYTES = 5 * 1024 * 1024;

const VOCES = ['Voz principal', 'Soprano', 'Contralto', 'Tenor', 'Voz grave', 'Coros'];
/** ¿La partitura es para quien tiene estos roles? El teclado lee las de piano y las voces las de voz. */
export const esDeMiRol = (instrumento, roles = []) => roles.includes(instrumento) || (instrumento === 'Piano' && roles.includes('Teclado')) || (instrumento === 'Voz' && roles.some((r) => VOCES.includes(r)));
/** Las partituras de un culto en el orden de las canciones: las de mi instrumento o, si no hay, todas. */
export function delCulto(servicio, partituras, roles = []) {
  const todas = (servicio?.items || []).flatMap((i) => partituras.filter((p) => p.songId === i.songId));
  const unicas = [...new Set(todas)], mias = unicas.filter((p) => esDeMiRol(p.instrument, roles));
  return { lista: mias.length ? mias : unicas, mias: mias.length };
}

/** Quienes leen partitura y van a este culto, con las canciones que todavía no tienen la suya. */
const LEEN = ['Violín', 'Flauta'];
export function sinPartitura(servicio, partituras, personas = []) {
  const van = (servicio?.team || []).filter((t) => t.status !== 'no').map((t) => (t.role ? puestos(t.role) : personas.find((p) => p.id === t.pid)?.roles || [])).flat();
  const canciones = [...new Set((servicio?.items || []).map((i) => i.songId))];
  return LEEN.filter((i) => van.includes(i)).map((instrumento) => ({ instrumento, faltan: canciones.filter((id) => !partituras.some((p) => p.songId === id && p.instrument === instrumento)) })).filter((x) => x.faltan.length);
}

const clave = (path) => new URL(`partituras-local/${path}`, location.href).href;
const abrir = () => (globalThis.caches ? caches.open(CACHE_PARTITURAS) : null);

export async function guardarLocal(path, blob) {
  const c = await abrir();
  await c?.put(clave(path), new Response(blob, { headers: { 'Content-Type': blob.type } }));
}

const bajandose = new Map(); // con mala señal, varias pantallas pedían el mismo archivo a la vez
/** El archivo desde el teléfono; si no está, se baja una vez y queda guardado. */
export function obtener(path, api) {
  if (!bajandose.has(path)) bajandose.set(path, traer(path, api).finally(() => bajandose.delete(path)));
  return bajandose.get(path);
}
async function traer(path, api) {
  const hit = await (await abrir())?.match(clave(path));
  if (hit) return hit.blob();
  if (!api) throw new Error('sin base');
  const blob = await api.bajarArchivo(path);
  await guardarLocal(path, blob).catch(() => {});
  return blob;
}

/** Baja en segundo plano las que falten, para tenerlas a mano sin señal. */
export async function descargarTodas(scores, api) {
  if (!api || globalThis.navigator?.onLine === false) return;
  for (const s of scores) await obtener(s.path, api).catch(() => {});
}

/** Las fotos grandes del teléfono se achican para que suban rápido. */
export async function preparar(file) {
  if (!file.type.startsWith('image/') || (file.size < 1.5e6 && EXT[file.type])) return file;
  const img = await createImageBitmap(file);
  const k = Math.min(1, 2200 / Math.max(img.width, img.height));
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('imagen'))), 'image/jpeg', 0.85));
}
