// Base compartida (Supabase). La llave es la publicable; quién puede ver y cambiar cada espacio lo decide la base
// según la sesión (supabase/espacios.sql). La base guarda las versiones anteriores.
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

const rpc = (cfg, fn, body, extra) => pedir(`${cfg.url}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: cfg.key, ...extra },
  body: JSON.stringify(body),
}, 15000, (r) => { if (!r.ok) throw Object.assign(new Error(`${fn} ${r.status}`), { sinAcceso: r.status === 401 || r.status === 403 }); return r.json(); });

// Las partituras van a un depósito de lectura pública donde solo se puede agregar (ver supabase/partituras.sql).
const archivo = (url, opts, leer = (r) => r) => pedir(url, opts, 60000, (r) => { if (!r.ok) throw new Error(`archivo ${r.status}`); return leer(r); });

/** token(): la sesión vigente, o null si no hay cuenta. Filadelfia es el espacio que la base supone si no se dice otro. */
export function remoto(cfg = NUBE, { espacio = 'filadelfia', token } = {}) {
  const sesion = async () => { const t = await token?.(); return t ? { Authorization: `Bearer ${t}` } : {}; };
  const otro = espacio === 'filadelfia' ? {} : { p_espacio: espacio };
  const llamar = async (fn, body) => rpc(cfg, fn, { ...body, ...otro }, await sesion());
  const subirA = async (deposito, path, blob) => archivo(`${cfg.url}/storage/v1/object/${deposito}/${path}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': blob.type, ...(await sesion()) }, body: blob });
  return {
    subirArchivo: (path, blob) => subirA('partituras', path, blob),
    subirAudio: (path, blob) => subirA('audios', path, blob),
    bajarArchivo: (path) => archivo(`${cfg.url}/storage/v1/object/public/partituras/${path}`, {}, (r) => r.blob()),
    leer: (desde) => llamar('leer_cancionero', { p_desde: desde }),
    subir: (items) => llamar('subir_cancionero', { p_items: items }),
  };
}
