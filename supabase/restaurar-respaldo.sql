-- Recuperar una canción o un servicio desde el respaldo semanal (probado el 28/12/2026 dentro de una transacción deshecha).
-- Se usa en el panel de Supabase, en «SQL Editor».

-- 1) Qué respaldos hay y qué tiene el más nuevo.
select fecha, jsonb_array_length(datos) as elementos from public.cancionero_respaldos order by fecha desc;

select x->>'tipo' as tipo, x->>'id' as id, coalesce(x->'data'->>'title', x->'data'->>'name') as nombre
from (select datos from public.cancionero_respaldos order by fecha desc limit 1) u, jsonb_array_elements(u.datos) x
order by 1, 3;

-- 2) Recuperar uno: cambiar TIPO ('song', 'setlist' o 'score') e ID por los de la lista de arriba.
--    Queda como la copia y con hora nueva, así los teléfonos lo bajan.
-- update public.cancionero_items c
--    set data = jsonb_set(r.x->'data', '{updatedAt}', to_jsonb((extract(epoch from now()) * 1000)::bigint)),
--        updated_at = (extract(epoch from now()) * 1000)::bigint, deleted = false,
--        seq = nextval('public.cancionero_seq'), guardado = now()
--   from (select jsonb_array_elements(datos) as x from (select datos from public.cancionero_respaldos order by fecha desc limit 1) u) r
--  where r.x->>'tipo' = 'TIPO' and r.x->>'id' = 'ID' and c.tipo = 'TIPO' and c.id = 'ID' and r.x->'data' <> 'null'::jsonb;
