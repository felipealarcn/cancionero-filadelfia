-- En un culto: las canciones y los tonos los cambia quien lo dirige (o un líder), y si alguien va o no va
-- lo dice esa persona (o un líder). Quién dirige lo pone un líder. (30/12/2026)
-- Devuelve lo que sí se puede guardar de lo que mandó un teléfono que no es de un líder.
create or replace function public.cancionero_culto_permitido(p_antes jsonb, p_nuevo jsonb, p_mia text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  r jsonb := p_nuevo; antes jsonb; nuevo jsonb; equipo jsonb; fuera jsonb; k text; dirige boolean;
  hoy text := to_char(now() at time zone 'America/Santiago', 'YYYY-MM-DD');
begin
  antes := case when jsonb_typeof(p_antes->'team') = 'array' then p_antes->'team' else '[]'::jsonb end;
  nuevo := case when jsonb_typeof(p_nuevo->'team') = 'array' then p_nuevo->'team' else '[]'::jsonb end;
  dirige := coalesce(p_antes->>'date', '9999') >= hoy and exists (
    select 1 from jsonb_array_elements(antes) t where t->>'pid' = p_mia and 'Dirección' = any(string_to_array(coalesce(t->>'role', ''), ' + ')));
  if not dirige then
    foreach k in array array['items', 'quitados', 'orderAt'] loop
      r := case when p_antes ? k then jsonb_set(r, array[k], p_antes->k) else r - k end;
    end loop;
  end if;
  -- El equipo: lo propio como venga; lo de los demás conserva su respuesta y nadie sale. Se puede sumar gente.
  with a as (select e, e->>'pid' as pid, n from jsonb_array_elements(antes) with ordinality x(e, n)),
       b as (select e, e->>'pid' as pid, n from jsonb_array_elements(nuevo) with ordinality x(e, n)),
       j as (
         select coalesce(a.n, 100000 + b.n) as orden, coalesce(a.pid, b.pid) as pid, a.e as viejo, b.e as ahora
         from a full join b on a.pid = b.pid),
       f as (
         select orden, pid, viejo, case
           when pid = p_mia then ahora
           when viejo is null then ahora || '{"status":"pending"}'::jsonb
           when ahora is null then viejo
           else ((ahora - 'status' - 'listo') || jsonb_strip_nulls(jsonb_build_object('status', viejo->'status', 'listo', viejo->'listo')))
         end as e from j)
  select coalesce(jsonb_agg(
    case when 'Dirección' = any(string_to_array(coalesce(e->>'role', ''), ' + '))
           and not ('Dirección' = any(string_to_array(coalesce(viejo->>'role', ''), ' + ')))
      then jsonb_set(e, '{role}', to_jsonb(array_to_string(array_remove(string_to_array(e->>'role', ' + '), 'Dirección'), ' + ')))
      else e end order by orden), '[]'::jsonb)
  into equipo from f where e is not null;
  if p_nuevo ? 'team' or p_antes ? 'team' then r := jsonb_set(r, '{team}', equipo); end if;
  -- Solo la constancia de haberse salido uno mismo.
  fuera := coalesce(p_antes->'teamQuitados', '{}'::jsonb);
  if p_nuevo->'teamQuitados' ? p_mia then fuera := jsonb_set(fuera, array[p_mia], p_nuevo->'teamQuitados'->p_mia); end if;
  r := case when fuera = '{}'::jsonb then r - 'teamQuitados' else jsonb_set(r, '{teamQuitados}', fuera) end;
  return r;
end $$;
revoke all on function public.cancionero_culto_permitido(jsonb, jsonb, text) from public, anon, authenticated;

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
      if not v_manda and v_tipo = 'setlist' and not v_del and not v_old.deleted then
        v_data := public.cancionero_culto_permitido(v_old.data, v_data, v_mia);
        continue when v_data = v_old.data;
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
