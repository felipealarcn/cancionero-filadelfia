// Base compartida (Supabase). La llave es la publicable: solo permite llamar a leer_cancionero y subir_cancionero.
// No hay clave de equipo (decisión del 20/12/2026): quien tenga la app puede ver y editar; la base guarda las versiones anteriores.
// Si url/key quedan vacías, la app funciona solo con el teléfono.
export const NUBE = { url: 'https://ojjvfxhryitqmqmfflau.supabase.co', key: 'sb_publishable_OPh9pTO63yURfJ7Qt66wFA_aE8WBn6w' };

async function rpc(cfg, fn, body) {
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout?.(15000),
  });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return r.json();
}

// Las partituras van a un depósito de lectura pública donde solo se puede agregar (ver supabase/partituras.sql).
async function archivo(url, opts) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout?.(60000) });
  if (!r.ok) throw new Error(`archivo ${r.status}`);
  return r;
}

export const remoto = (cfg = NUBE) => ({
  subirArchivo: (path, blob) => archivo(`${cfg.url}/storage/v1/object/partituras/${path}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': blob.type }, body: blob }),
  bajarArchivo: async (path) => (await archivo(`${cfg.url}/storage/v1/object/public/partituras/${path}`)).blob(),
  leer: (desde) => rpc(cfg, 'leer_cancionero', { p_desde: desde }),
  subir: (items) => rpc(cfg, 'subir_cancionero', { p_items: items }),
});
