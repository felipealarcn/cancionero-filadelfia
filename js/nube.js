// Base compartida (Supabase). La llave es la publicable: solo permite llamar a leer_cancionero y subir_cancionero.
// No hay clave de equipo (decisión del 20/12/2026): quien tenga la app puede ver y editar; la base guarda las versiones anteriores.
// Si url/key quedan vacías, la app funciona solo con el teléfono.
export const NUBE = { url: 'https://ojjvfxhryitqmqmfflau.supabase.co', key: 'sb_publishable_OPh9pTO63yURfJ7Qt66wFA_aE8WBn6w' };

/** Rechaza si algo tarda más de ms, aunque la operación nunca responda. */
export function conLimite(promesa, ms, alVencer) {
  let t;
  return Promise.race([promesa, new Promise((_, no) => { t = setTimeout(() => { no(new Error('sin respuesta')); alVencer?.(); }, ms); })]).finally(() => clearTimeout(t));
}
/** Pide y lee la respuesta completa dentro del plazo. Con AbortController: los iPhone antiguos no tienen AbortSignal.timeout. */
export function pedir(url, opts, ms, leer) {
  const c = new AbortController();
  return conLimite(fetch(url, { ...opts, signal: c.signal }).then(leer), ms, () => c.abort());
}

const rpc = (cfg, fn, body) => pedir(`${cfg.url}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: cfg.key },
  body: JSON.stringify(body),
}, 15000, (r) => { if (!r.ok) throw new Error(`${fn} ${r.status}`); return r.json(); });

// Las partituras van a un depósito de lectura pública donde solo se puede agregar (ver supabase/partituras.sql).
const archivo = (url, opts, leer = (r) => r) => pedir(url, opts, 60000, (r) => { if (!r.ok) throw new Error(`archivo ${r.status}`); return leer(r); });

export const remoto = (cfg = NUBE) => ({
  subirArchivo: (path, blob) => archivo(`${cfg.url}/storage/v1/object/partituras/${path}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': blob.type }, body: blob }),
  subirAudio: (path, blob) => archivo(`${cfg.url}/storage/v1/object/audios/${path}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': blob.type }, body: blob }),
  bajarArchivo: (path) => archivo(`${cfg.url}/storage/v1/object/public/partituras/${path}`, {}, (r) => r.blob()),
  leer: (desde) => rpc(cfg, 'leer_cancionero', { p_desde: desde }),
  subir: (items) => rpc(cfg, 'subir_cancionero', { p_items: items }),
});
