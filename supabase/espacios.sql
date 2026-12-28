-- Espacios separados (28/12/2026): «Filadelfia», «Campamento» y los que se creen después, sin verse entre sí.
-- Solo el administrador de la app (cancionero_admin) crea, abre, cierra, programa y elimina espacios.
-- Filadelfia parte «publico» (cualquiera con la app, como hasta hoy) y se cierra desde el panel o al final del cambio.
select public.cancionero_respaldar();

create table public.cancionero_espacios (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'), nombre text not null check (length(btrim(nombre)) between 1 and 40), creado timestamptz not null default now(),
  publico boolean not null default false,   -- se ve sin cuenta (solo Filadelfia)
  abierto boolean not null default true,    -- apagado: nadie más que el administrador entra
  recibe boolean not null default true,     -- acepta solicitudes de gente nueva
  abre date, cierra date                    -- opcional: desde y hasta cuándo está abierto
);
create table public.cancionero_admin (usuario uuid primary key references auth.users(id) on delete cascade);
alter table public.cancionero_admin enable row level security;
revoke all on public.cancionero_admin from anon, authenticated;
alter table public.cancionero_espacios enable row level security;
revoke all on public.cancionero_espacios from anon, authenticated;
insert into public.cancionero_espacios (id, nombre, publico, creado) values ('filadelfia', 'Filadelfia', true, now()), ('campamento', 'Campamento', false, now() + interval '1 second');
insert into public.cancionero_admin select usuario from public.cancionero_cuentas where aprobada and lider order by creada limit 1;

alter table public.cancionero_items add column espacio text not null default 'filadelfia' references public.cancionero_espacios(id);
create index cancionero_items_espacio on public.cancionero_items (espacio, seq);
alter table public.cancionero_cuentas add column espacio text not null default 'filadelfia' references public.cancionero_espacios(id);
alter table public.cancionero_cuentas drop constraint cancionero_cuentas_pkey, add primary key (usuario, espacio);
-- Un mismo teléfono puede recibir avisos de los dos.
alter table public.cancionero_push drop constraint cancionero_push_pkey, add primary key (endpoint, persona);

drop function public.cancionero_aceptada();
-- cancionero_aceptada/lider/principal se vuelven a crear abajo, con el espacio.
drop function public.cancionero_lider() cascade;
drop function public.cancionero_principal() cascade;

create function public.cancionero_es_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cancionero_admin where usuario = auth.uid());
$$;
-- Abierto y dentro de sus fechas (hora de Chile).
create function public.cancionero_activo(p_espacio text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cancionero_espacios e, (select (now() at time zone 'America/Santiago')::date as hoy) h
    where e.id = p_espacio and e.abierto and (e.abre is null or h.hoy >= e.abre) and (e.cierra is null or h.hoy <= e.cierra));
$$;
create function public.cancionero_aceptada(p_espacio text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio and aprobada)
    and (public.cancionero_activo(p_espacio) or public.cancionero_es_admin());
$$;
create function public.cancionero_lider(p_espacio text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.cancionero_es_admin() or (public.cancionero_aceptada(p_espacio)
    and exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio and (lider or area is not null)));
$$;
create function public.cancionero_principal(p_espacio text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.cancionero_es_admin() or (public.cancionero_aceptada(p_espacio)
    and exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio and lider));
$$;
-- Quién puede leer y escribir un espacio.
create function public.cancionero_puede(p_espacio text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.cancionero_es_admin() or public.cancionero_aceptada(p_espacio)
    or exists (select 1 from public.cancionero_espacios where id = p_espacio and publico and public.cancionero_activo(p_espacio));
$$;
-- Para subir partituras y audios: hay un espacio a la vista de todos, o quien sube pertenece a alguno.
create function public.cancionero_puede_subir() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cancionero_espacios where publico and public.cancionero_activo(id))
    or exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and aprobada);
$$;

drop function public.leer_cancionero(bigint);
create function public.leer_cancionero(p_desde bigint default 0, p_espacio text default 'filadelfia')
returns table(tipo text, id text, data jsonb, updated_at bigint, deleted boolean, seq bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.cancionero_puede(p_espacio) then raise exception 'sin acceso' using errcode = '42501'; end if;
  return query select i.tipo, i.id, i.data, i.updated_at, i.deleted, i.seq from public.cancionero_items i
    where i.espacio = p_espacio and i.seq > coalesce(p_desde, 0) order by i.seq limit 500;
end $$;

drop function public.subir_cancionero(jsonb);
create function public.subir_cancionero(p_items jsonb, p_espacio text default 'filadelfia')
 returns integer language plpgsql security definer set search_path = '' as $function$
declare
  x jsonb; v_tipo text; v_id text; v_ts bigint; v_del boolean; v_data jsonb;
  v_old public.cancionero_items%rowtype; v_existe boolean; n integer := 0;
begin
  if not public.cancionero_puede(p_espacio) then raise exception 'sin acceso' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 200 then
    raise exception 'lote no válido';
  end if;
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

drop function public.mi_cuenta();
create function public.mi_cuenta(p_espacio text default 'filadelfia') returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('persona', persona, 'numero', numero, 'aprobada', aprobada, 'lider', lider, 'area', case when aprobada then area end)
  from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio;
$$;
create function public.mis_espacios() returns table(espacio text, nombre text, aprobada boolean, activo boolean) language sql stable security definer set search_path = '' as $$
  select e.id, e.nombre, coalesce(c.aprobada, false), public.cancionero_activo(e.id)
  from public.cancionero_espacios e left join public.cancionero_cuentas c on c.espacio = e.id and c.usuario = auth.uid()
  where c.usuario is not null or public.cancionero_es_admin() order by e.creado, e.id;
$$;

drop function public.guardar_cuenta(text, text);
create function public.guardar_cuenta(p_persona text, p_numero text, p_espacio text default 'filadelfia') returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  if p_numero !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and espacio = p_espacio and not deleted) then raise exception 'persona no encontrada'; end if;
  if not exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio)
     and not exists (select 1 from public.cancionero_espacios where id = p_espacio and recibe and public.cancionero_activo(p_espacio)) then raise exception 'no recibe'; end if;
  insert into public.cancionero_cuentas as c (usuario, persona, numero, espacio) values (auth.uid(), p_persona, p_numero, p_espacio)
    on conflict (usuario, espacio) do update set numero = excluded.numero, aprobada = c.lider or (c.aprobada and c.persona = excluded.persona),
      area = case when c.persona = excluded.persona then c.area end, persona = excluded.persona;
  return public.mi_cuenta(p_espacio);
end $$;

-- Pedir entrar a un espacio sin poder ver nada de él: la base busca tu ficha por nombre o la crea.
create function public.pedir_entrar(p_espacio text, p_persona text, p_nombre text, p_roles jsonb, p_numero text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id text; v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  if exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio) then return public.mi_cuenta(p_espacio); end if;
  if not exists (select 1 from public.cancionero_espacios where id = p_espacio and recibe and public.cancionero_activo(p_espacio)) then raise exception 'no recibe'; end if;
  if p_numero !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if length(v_nombre) not between 1 and 80 or jsonb_typeof(p_roles) is distinct from 'array' or pg_column_size(p_roles) > 2000 then raise exception 'datos no válidos'; end if;
  if (select count(*) from public.cancionero_cuentas where espacio = p_espacio and not aprobada) >= 40 then raise exception 'demasiadas solicitudes'; end if;
  perform pg_advisory_xact_lock(hashtext('cancionero'));
  select i.id into v_id from public.cancionero_items i
    where i.tipo = 'person' and i.espacio = p_espacio and not i.deleted and (i.id = p_persona or lower(btrim(i.data->>'name')) = lower(v_nombre))
      and not exists (select 1 from public.cancionero_cuentas c where c.persona = i.id)
    order by (i.id = p_persona) desc limit 1;
  if v_id is null then
    -- el mismo id del teléfono si está libre: así su foto sube sola cuando lo acepten
    v_id := case when p_persona ~ '^[A-Za-z0-9_-]{6,80}$' and not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona) then p_persona else gen_random_uuid()::text end;
    insert into public.cancionero_items (tipo, id, data, updated_at, deleted, seq, espacio)
      values ('person', v_id, jsonb_build_object('id', v_id, 'name', v_nombre, 'roles', p_roles), (extract(epoch from now()) * 1000)::bigint, false, nextval('public.cancionero_seq'), p_espacio);
  end if;
  insert into public.cancionero_cuentas (usuario, persona, numero, espacio) values (auth.uid(), v_id, p_numero, p_espacio);
  return public.mi_cuenta(p_espacio);
end $$;

drop function public.cuentas_equipo();
create function public.cuentas_equipo(p_espacio text default 'filadelfia') returns table(cuenta uuid, persona text, nombre text, lider boolean, area text) language sql stable security definer set search_path = '' as $$
  select c.usuario, c.persona, coalesce(i.data->>'name', 'Sin ficha'), c.lider, c.area from public.cancionero_cuentas c
  left join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where c.espacio = p_espacio and c.aprobada and public.cancionero_lider(p_espacio) order by c.creada limit 300;
$$;
drop function public.cuentas_por_aceptar();
create function public.cuentas_por_aceptar(p_espacio text default 'filadelfia') returns table(cuenta uuid, persona text, nombre text) language sql stable security definer set search_path = '' as $$
  select c.usuario, c.persona, i.data->>'name' from public.cancionero_cuentas c
  join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where c.espacio = p_espacio and not c.aprobada and public.cancionero_lider(p_espacio) order by c.creada limit 50;
$$;
drop function public.responder_cuenta(uuid, boolean);
create function public.responder_cuenta(p_cuenta uuid, p_si boolean, p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.cancionero_lider(p_espacio) then return false; end if;
  if not p_si then delete from public.cancionero_cuentas where usuario = p_cuenta and espacio = p_espacio and not aprobada; return found; end if;
  update public.cancionero_cuentas set aprobada = true where usuario = p_cuenta and espacio = p_espacio and not aprobada; return found;
exception when unique_violation then return false;
end $$;
drop function public.nombrar_lider(uuid, text);
create function public.nombrar_lider(p_cuenta uuid, p_area text, p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.cancionero_principal(p_espacio) or p_cuenta = auth.uid() then return false; end if;
  -- «ministerio» (líder del espacio) solo lo entrega el administrador
  if public.cancionero_es_admin() then
    update public.cancionero_cuentas set lider = coalesce(p_area = 'ministerio', false), area = nullif(nullif(p_area, 'ministerio'), '') where usuario = p_cuenta and espacio = p_espacio and aprobada;
  else
    update public.cancionero_cuentas set area = nullif(p_area, '') where usuario = p_cuenta and espacio = p_espacio and aprobada and not lider;
  end if;
  return found;
end $$;
drop function public.quitar_cuenta(uuid);
create function public.quitar_cuenta(p_cuenta uuid, p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.cancionero_principal(p_espacio) or p_cuenta = auth.uid() then return false; end if;
  if exists (select 1 from public.cancionero_admin where usuario = p_cuenta) then return false; end if;
  delete from public.cancionero_cuentas where usuario = p_cuenta and espacio = p_espacio and (not lider or public.cancionero_es_admin());
  if not found then return false; end if;
  -- Si no pertenece a nada más, se borran también su correo y su contraseña.
  delete from auth.users where id = p_cuenta and not exists (select 1 from public.cancionero_cuentas where usuario = p_cuenta);
  return true;
end $$;
drop function public.lideres();
create function public.lideres(p_espacio text default 'filadelfia') returns table(persona text, area text) language sql stable security definer set search_path = '' as $$
  select persona, case when lider then 'ministerio' else area end from public.cancionero_cuentas
  where espacio = p_espacio and aprobada and (lider or area is not null) and public.cancionero_puede(p_espacio);
$$;
create or replace function public.numeros_servicio(p_servicio text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(c.persona, c.numero), '{}'::jsonb)
  from public.cancionero_cuentas c
  where c.aprobada and exists (
    select 1 from public.cancionero_items i
    where i.tipo = 'setlist' and i.id = p_servicio and i.espacio = c.espacio and public.cancionero_aceptada(i.espacio) and not i.deleted
      -- fuera de Filadelfia todos están en todos los servicios; en Filadelfia, los convocados
      and (i.espacio <> 'filadelfia' or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(i.data->'team') = 'array' then i.data->'team' else '[]'::jsonb end) t where t->>'pid' = c.persona))
      and i.data->>'date' >= to_char(now() at time zone 'America/Santiago' - interval '1 day', 'YYYY-MM-DD'));
$$;
create or replace function public.push_suscribir(p_endpoint text, p_p256dh text, p_auth text, p_persona text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_espacio text;
begin
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000
     or length(p_p256dh) not between 60 and 120 or length(p_auth) not between 10 and 60 then return false; end if;
  select espacio into v_espacio from public.cancionero_items where tipo = 'person' and id = p_persona and not deleted;
  if v_espacio is null or not public.cancionero_puede(v_espacio) then return false; end if;
  if (select count(*) from public.cancionero_push) >= 600 then return false; end if;
  -- En cada espacio, el teléfono es de una sola persona.
  delete from public.cancionero_push s where s.endpoint = p_endpoint and s.persona <> p_persona
    and exists (select 1 from public.cancionero_items i where i.tipo = 'person' and i.id = s.persona and i.espacio = v_espacio);
  insert into public.cancionero_push (endpoint, p256dh, auth, persona) values (p_endpoint, p_p256dh, p_auth, p_persona)
    on conflict (endpoint, persona) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end $$;

-- El panel del administrador. Cada función comprueba que sea él.
create function public.admin_soy() returns boolean language sql stable security definer set search_path = '' as $$ select public.cancionero_es_admin(); $$;
create function public.admin_espacios() returns table(id text, nombre text, publico boolean, abierto boolean, recibe boolean, abre date, cierra date, activo boolean, cuentas bigint, piden bigint, canciones bigint, servicios bigint)
language sql stable security definer set search_path = '' as $$
  select e.id, e.nombre, e.publico, e.abierto, e.recibe, e.abre, e.cierra, public.cancionero_activo(e.id),
    (select count(*) from public.cancionero_cuentas c where c.espacio = e.id and c.aprobada),
    (select count(*) from public.cancionero_cuentas c where c.espacio = e.id and not c.aprobada),
    (select count(*) from public.cancionero_items i where i.espacio = e.id and i.tipo = 'song' and not i.deleted),
    (select count(*) from public.cancionero_items i where i.espacio = e.id and i.tipo = 'setlist' and not i.deleted)
  from public.cancionero_espacios e where public.cancionero_es_admin() order by e.creado, e.id;
$$;
-- El administrador queda como líder en cada espacio, con su misma ficha copiada.
create function public.cancionero_sumar_admin(p_espacio text) returns void language plpgsql security definer set search_path = '' as $$
declare v record; v_id text;
begin
  for v in select distinct on (c.usuario) c.usuario, c.numero, i.data from public.cancionero_admin a
      join public.cancionero_cuentas c on c.usuario = a.usuario join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona
      where not exists (select 1 from public.cancionero_cuentas x where x.usuario = a.usuario and x.espacio = p_espacio)
      order by c.usuario, (c.espacio = 'filadelfia') desc loop
    v_id := gen_random_uuid()::text;
    insert into public.cancionero_items (tipo, id, data, updated_at, deleted, seq, espacio)
      values ('person', v_id, (v.data - 'disp') || jsonb_build_object('id', v_id), (extract(epoch from now()) * 1000)::bigint, false, nextval('public.cancionero_seq'), p_espacio);
    insert into public.cancionero_cuentas (usuario, persona, numero, aprobada, lider, espacio) values (v.usuario, v_id, v.numero, true, false, p_espacio); -- el administrador entra, sin ser líder
  end loop;
end $$;
-- Crea el espacio o cambia cómo está. Filadelfia no se cierra ni tiene fechas; solo ella puede quedar a la vista sin cuenta.
create function public.admin_guardar_espacio(p_id text, p_nombre text, p_abierto boolean, p_recibe boolean, p_publico boolean, p_abre date default null, p_cierra date default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare es_casa boolean := p_id = 'filadelfia';
begin
  if not public.cancionero_es_admin() then return false; end if;
  if p_abre is not null and p_cierra is not null and p_cierra < p_abre then return false; end if;
  if not exists (select 1 from public.cancionero_espacios where id = p_id) and (select count(*) from public.cancionero_espacios) >= 12 then return false; end if;
  insert into public.cancionero_espacios (id, nombre, publico, abierto, recibe, abre, cierra)
    values (p_id, btrim(p_nombre), es_casa and p_publico, es_casa or p_abierto, p_recibe, case when not es_casa then p_abre end, case when not es_casa then p_cierra end)
    on conflict (id) do update set nombre = excluded.nombre, publico = excluded.publico, abierto = excluded.abierto, recibe = excluded.recibe, abre = excluded.abre, cierra = excluded.cierra;
  perform public.cancionero_sumar_admin(p_id);
  return true;
end $$;
-- Borra un espacio con todo lo suyo. Antes guarda un respaldo. Filadelfia no se puede.
create function public.admin_borrar_espacio(p_id text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_cuentas uuid[];
begin
  if not public.cancionero_es_admin() or p_id = 'filadelfia' or not exists (select 1 from public.cancionero_espacios where id = p_id) then return false; end if;
  perform public.cancionero_respaldar();
  select coalesce(array_agg(usuario), '{}') into v_cuentas from public.cancionero_cuentas where espacio = p_id;
  delete from public.cancionero_push where persona in (select id from public.cancionero_items where espacio = p_id and tipo = 'person');
  delete from public.cancionero_avisos where servicio in (select id from public.cancionero_items where espacio = p_id and tipo = 'setlist');
  delete from public.cancionero_historial h using public.cancionero_items i where i.espacio = p_id and h.tipo = i.tipo and h.id = i.id;
  delete from public.cancionero_cuentas where espacio = p_id;
  delete from public.cancionero_items where espacio = p_id;
  delete from public.cancionero_espacios where id = p_id;
  delete from auth.users u where u.id = any(v_cuentas) and not exists (select 1 from public.cancionero_cuentas c where c.usuario = u.id)
    and not exists (select 1 from public.cancionero_admin a where a.usuario = u.id);
  return true;
end $$;

-- Archivos: agregar solo quien puede.
alter policy "partituras: agregar" on storage.objects with check (bucket_id = 'partituras' and name ~ '^[A-Za-z0-9_-]+\.(pdf|jpg|png)$' and public.cancionero_puede_subir());
alter policy "audios: agregar" on storage.objects with check (bucket_id = 'audios' and name ~ '^[A-Za-z0-9_-]+\.(m4a|mp3|webm|ogg|wav)$' and public.cancionero_puede_subir());

-- Permisos: lo interno no lo llama nadie; lo de cuentas y el panel, solo con sesión.
revoke execute on function public.cancionero_es_admin(), public.cancionero_activo(text), public.cancionero_aceptada(text), public.cancionero_lider(text), public.cancionero_principal(text),
  public.cancionero_puede(text), public.cancionero_sumar_admin(text) from public, anon, authenticated;
revoke execute on function public.cancionero_puede_subir() from public;
grant execute on function public.cancionero_puede_subir() to anon, authenticated;
revoke execute on function public.mi_cuenta(text), public.mis_espacios(), public.guardar_cuenta(text, text, text), public.pedir_entrar(text, text, text, jsonb, text),
  public.cuentas_equipo(text), public.cuentas_por_aceptar(text), public.responder_cuenta(uuid, boolean, text), public.nombrar_lider(uuid, text, text), public.quitar_cuenta(uuid, text),
  public.admin_soy(), public.admin_espacios(), public.admin_guardar_espacio(text, text, boolean, boolean, boolean, date, date), public.admin_borrar_espacio(text) from public, anon;
grant execute on function public.mi_cuenta(text), public.mis_espacios(), public.guardar_cuenta(text, text, text), public.pedir_entrar(text, text, text, jsonb, text),
  public.cuentas_equipo(text), public.cuentas_por_aceptar(text), public.responder_cuenta(uuid, boolean, text), public.nombrar_lider(uuid, text, text), public.quitar_cuenta(uuid, text),
  public.admin_soy(), public.admin_espacios(), public.admin_guardar_espacio(text, text, boolean, boolean, boolean, date, date), public.admin_borrar_espacio(text) to authenticated;
grant execute on function public.leer_cancionero(bigint, text), public.subir_cancionero(jsonb, text), public.lideres(text) to anon, authenticated;

-- El administrador lidera también el Campamento, con su misma ficha copiada.
select public.cancionero_sumar_admin('campamento');

-- Lo que se puede elegir en la primera pantalla, sin cuenta: solo los nombres de los que reciben gente.
create function public.espacios_abiertos() returns table(id text, nombre text, publico boolean) language sql stable security definer set search_path = '' as $$
  select e.id, e.nombre, e.publico from public.cancionero_espacios e
  where e.id = 'filadelfia' or (e.recibe and public.cancionero_activo(e.id)) order by e.creado, e.id;
$$;
revoke execute on function public.espacios_abiertos() from public;
grant execute on function public.espacios_abiertos() to anon, authenticated;
