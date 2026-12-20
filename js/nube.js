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

export const remoto = (cfg = NUBE) => ({
  leer: (desde) => rpc(cfg, 'leer_cancionero', { p_desde: desde }),
  subir: (items) => rpc(cfg, 'subir_cancionero', { p_items: items }),
});
