-- Eliminar y corregir fichas ajenas: solo los líderes (del ministerio o de área) y el administrador (29/12/2026).
-- Los demás siguen agregando y editando canciones, servicios y partituras, y su propia ficha.
-- Reemplaza la función de espacios.sql; lo único nuevo es v_manda, v_mia y el bloque «No se acepta».
select public.cancionero_respaldar();

-- Lo que se creó sin querer y quedó vacío lo puede quitar cualquiera.
create or replace function public.cancionero_en_blanco(p_tipo text, d jsonb) returns boolean language sql immutable set search_path = '' as $$
  select case p_tipo
    when 'song' then btrim(coalesce(d->>'title', '')) = '' and not exists (select 1 from jsonb_array_elements(d->'sections') s where btrim(coalesce(s.value->>'text', '')) <> '')
    when 'setlist' then jsonb_array_length(d->'items') = 0 and coalesce(jsonb_array_length(nullif(d->'team', 'null'::jsonb)), 0) = 0
    else false end;
$$;
revoke all on function public.cancionero_en_blanco(text, jsonb) from public, anon, authenticated;

create or replace function public.subir_cancionero(p_items jsonb, p_espacio text default 'filadelfia')
 returns integer language plpgsql security definer set search_path = '' as $function$
declare
  x jsonb; v_tipo text; v_id text; v_ts bigint; v_del boolean; v_data jsonb;
  v_old public.cancionero_items%rowtype; v_existe boolean; n integer := 0;
  v_manda boolean; v_mia text;
begin
  if not public.cancionero_puede(p_espacio) then raise exception 'sin acceso' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 200 then
    raise exception 'lote no válido';
  end if;
  -- Un espacio a la vista de cualquiera sigue abierto para todos, como dice el panel.
  v_manda := public.cancionero_lider(p_espacio)
    or exists (select 1 from public.cancionero_espacios where id = p_espacio and publico and public.cancionero_activo(p_espacio));
  select persona into v_mia from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio;
  -- una subida a la vez: así el orden de seq es el orden en que quedan visibles
  perform pg_advisory_xact_lock(hashtext('cancionero'));
  for x in select value from jsonb_array_elements(p_items) loop
    v_tipo := x->>'tipo'; v_id := x->>'id';
    v_ts := (x->>'updated_at')::bigint;
    v_del := coalesce((x->>'deleted')::boolean, false);
    v_data := case when v_del then null else x->'data' end;
    -- se ignora lo mal formado para que no rompa los demás teléfonos
    continue when v_tipo is null or v_tipo not in ('song','setlist','score','person') or v_id is null or length(v_id) not between 1 and 80;
    continue when v_ts is null or v_ts > (extract(epoch from now()) * 1000)::bigint + 86400000;
    if not v_del then
      continue when jsonb_typeof(v_data) is distinct from 'object' or pg_column_size(v_data) > 100000 or v_data->>'id' is distinct from v_id;
      continue when v_tipo = 'song' and (jsonb_typeof(v_data->'title') is distinct from 'string'
        or jsonb_typeof(v_data->'sections') is distinct from 'array'
        or jsonb_typeof(v_data->'arrangements') is distinct from 'array');
      continue when v_tipo = 'score' and (jsonb_typeof(v_data->'title') is distinct from 'string'
        or coalesce(v_data->>'path', '') !~ '^[A-Za-z0-9_-]+\.(pdf|jpg|png)$');
      -- ni números ni correos, aunque un teléfono los mande
      if v_tipo = 'person' then
        v_data := jsonb_build_object('id', v_data->'id', 'name', v_data->'name', 'roles', v_data->'roles')
          || case
               when jsonb_typeof(x->'data'->'foto') = 'string' and (x->'data'->>'foto' = '' or (length(x->'data'->>'foto') <= 60000 and x->'data'->>'foto' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))
                 then jsonb_build_object('foto', x->'data'->'foto')
               else coalesce((select jsonb_build_object('foto', c.data->'foto') from public.cancionero_items c where c.tipo = 'person' and c.id = v_id and c.espacio = p_espacio and c.data ? 'foto'), '{}'::jsonb)
             end;
        v_data := v_data || case
               when jsonb_typeof(x->'data'->'disp') = 'object' and pg_column_size(x->'data'->'disp') < 3000
                    and not exists (select 1 from jsonb_each(x->'data'->'disp') e where e.key !~ '^\d{4}-\d{2}-\d{2}$' or e.value not in ('"si"'::jsonb, '"no"'::jsonb))
                 then jsonb_build_object('disp', x->'data'->'disp')
               else coalesce((select jsonb_build_object('disp', c.data->'disp') from public.cancionero_items c where c.tipo = 'person' and c.id = v_id and c.espacio = p_espacio and c.data ? 'disp'), '{}'::jsonb)
             end;
      end if;
      continue when v_tipo = 'person' and (jsonb_typeof(v_data->'name') is distinct from 'string'
        or length(btrim(v_data->>'name')) not between 1 and 80
        or jsonb_typeof(v_data->'roles') is distinct from 'array'
        or pg_column_size(v_data) > 66000);
      continue when v_tipo = 'setlist' and jsonb_typeof(v_data->'items') is distinct from 'array';
    end if;

    select * into v_old from public.cancionero_items c where c.tipo = v_tipo and c.id = v_id;
    v_existe := found;
    if v_existe then
      continue when v_old.espacio <> p_espacio; -- nadie toca lo de otro espacio
      continue when v_ts <= v_old.updated_at;
      if not v_manda and (
        (v_del and not v_old.deleted and not public.cancionero_en_blanco(v_old.tipo, v_old.data))
        or (v_tipo = 'person' and v_id is distinct from v_mia)
      ) then
        -- No se acepta. Lo que había vuelve a salir con hora más nueva, para que también se arregle en ese teléfono.
        update public.cancionero_items c
          set updated_at = v_ts + 1, seq = nextval('public.cancionero_seq'),
              data = case when c.data->>'espejo' = c.updated_at::text then c.data || jsonb_build_object('espejo', v_ts + 1) else c.data end
          where c.tipo = v_tipo and c.id = v_id;
        continue;
      end if;
      insert into public.cancionero_historial (tipo, id, data, updated_at, deleted)
        values (v_old.tipo, v_old.id, v_old.data, v_old.updated_at, v_old.deleted);
      delete from public.cancionero_historial h
        where h.tipo = v_tipo and h.id = v_id and h.n <= (
          select h2.n from public.cancionero_historial h2
          where h2.tipo = v_tipo and h2.id = v_id order by h2.n desc offset 200 limit 1);
      update public.cancionero_items c
        set data = v_data, updated_at = v_ts, deleted = v_del, seq = nextval('public.cancionero_seq'), guardado = now()
        where c.tipo = v_tipo and c.id = v_id;
    else
      continue when (select count(*) from public.cancionero_items where espacio = p_espacio) >= 3000;
      insert into public.cancionero_items (tipo, id, data, updated_at, deleted, seq, espacio)
        values (v_tipo, v_id, v_data, v_ts, v_del, nextval('public.cancionero_seq'), p_espacio);
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$function$;
