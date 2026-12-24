-- Personas y turnos compartidos (24/12/2026).
-- 1) Tipo 'person' en la base compartida: nombre y roles. El número nunca se guarda aquí.
alter table public.cancionero_items drop constraint cancionero_items_tipo_check;
alter table public.cancionero_items add constraint cancionero_items_tipo_check check (tipo in ('song', 'setlist', 'score', 'person'));

do $$
declare d text := pg_get_functiondef('public.subir_cancionero(jsonb)'::regprocedure);
begin
  d := replace(d, $a$('song','setlist','score')$a$, $b$('song','setlist','score','person')$b$);
  d := replace(d, $a$      continue when v_tipo = 'setlist' and$a$, $b$      -- esta tabla la lee cualquiera: ni números ni correos, aunque un teléfono los mande
      if v_tipo = 'person' then v_data := jsonb_build_object('id', v_data->'id', 'name', v_data->'name', 'roles', v_data->'roles'); end if;
      continue when v_tipo = 'person' and (jsonb_typeof(v_data->'name') is distinct from 'string'
        or length(btrim(v_data->>'name')) not between 1 and 80
        or jsonb_typeof(v_data->'roles') is distinct from 'array'
        or pg_column_size(v_data) > 4000);
      continue when v_tipo = 'setlist' and$b$);
  if position($c$'person' and$c$ in d) = 0 or position($c$'score','person'$c$ in d) = 0 then raise exception 'la función cambió: revisar a mano'; end if;
  execute d;
end $$;

-- 2) Cuentas (correo y contraseña los guarda Supabase Auth). Aquí va qué persona es cada cuenta y su número.
--    Nadie lee la tabla directamente: solo las funciones de abajo, y solo con la sesión iniciada.
--    Cualquiera puede crear una cuenta, así que no ve números hasta que alguien del equipo la acepte.
create table public.cancionero_cuentas (
  usuario uuid primary key references auth.users(id) on delete cascade,
  persona text not null check (length(persona) between 1 and 80),
  numero text not null check (numero ~ '^[0-9]{10,15}$'),
  aprobada boolean not null default false,
  creada timestamptz not null default now()
);
create unique index cancionero_cuentas_una_por_persona on public.cancionero_cuentas (persona) where aprobada;
alter table public.cancionero_cuentas enable row level security;
revoke all on public.cancionero_cuentas from anon, authenticated;

-- Freno para crear cuentas: 10 por minuto y 300 en total, entre todos. Solo lo usa la función «crear-cuenta».
create table public.cancionero_intentos (minuto timestamptz primary key, n integer not null);
alter table public.cancionero_intentos enable row level security;
revoke all on public.cancionero_intentos from anon, authenticated;
create function public.cancionero_freno() returns boolean language plpgsql security definer set search_path to '' as $$
declare v integer;
begin
  delete from public.cancionero_intentos where minuto < now() - interval '10 minutes';
  insert into public.cancionero_intentos as i values (date_trunc('minute', now()), 1)
    on conflict (minuto) do update set n = i.n + 1 returning n into v;
  return v <= 10 and (select count(*) from auth.users) < 300;
end $$;

create function public.cancionero_aceptada() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and aprobada);
$$;

-- Lo mío: solo devuelve la cuenta de quien pregunta.
create function public.mi_cuenta() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('persona', persona, 'numero', numero, 'aprobada', aprobada) from public.cancionero_cuentas where usuario = auth.uid();
$$;

-- Si una cuenta aceptada cambia de persona, hay que aceptarla de nuevo.
create function public.guardar_cuenta(p_persona text, p_numero text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  if p_numero !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and not deleted) then raise exception 'persona no encontrada'; end if;
  insert into public.cancionero_cuentas as c (usuario, persona, numero) values (auth.uid(), p_persona, p_numero)
    on conflict (usuario) do update set numero = excluded.numero, aprobada = c.aprobada and c.persona = excluded.persona, persona = excluded.persona;
  return public.mi_cuenta();
end $$;

-- Los números de quienes sirven en un servicio que viene. Nunca la lista completa.
create function public.numeros_servicio(p_servicio text) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_object_agg(c.persona, c.numero), '{}'::jsonb)
  from public.cancionero_cuentas c
  where c.aprobada and public.cancionero_aceptada() and exists (
    select 1 from public.cancionero_items i, jsonb_array_elements(case when jsonb_typeof(i.data->'team') = 'array' then i.data->'team' else '[]'::jsonb end) t
    where i.tipo = 'setlist' and i.id = p_servicio and not i.deleted and t->>'pid' = c.persona
      and i.data->>'date' >= to_char(now() at time zone 'America/Santiago' - interval '1 day', 'YYYY-MM-DD'));
$$;

-- Quién espera que lo acepten: solo el nombre, sin correo ni número.
create function public.cuentas_por_aceptar() returns table (cuenta uuid, persona text, nombre text) language sql stable security definer set search_path to '' as $$
  select c.usuario, c.persona, i.data->>'name' from public.cancionero_cuentas c
  join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where not c.aprobada and public.cancionero_aceptada() order by c.creada limit 50;
$$;
create function public.responder_cuenta(p_cuenta uuid, p_si boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.cancionero_aceptada() then return false; end if;
  if not p_si then delete from public.cancionero_cuentas where usuario = p_cuenta and not aprobada; return found; end if;
  update public.cancionero_cuentas set aprobada = true where usuario = p_cuenta and not aprobada; return found;
exception when unique_violation then return false; -- esa persona ya tiene su cuenta
end $$;

-- Borra la cuenta propia, con su correo y su número.
create function public.borrar_cuenta() returns void language sql security definer set search_path to '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.cancionero_freno(), public.cancionero_aceptada(), public.mi_cuenta(), public.guardar_cuenta(text, text), public.numeros_servicio(text),
  public.cuentas_por_aceptar(), public.responder_cuenta(uuid, boolean), public.borrar_cuenta() from public, anon, authenticated;
grant execute on function public.cancionero_freno() to service_role;
grant execute on function public.mi_cuenta(), public.guardar_cuenta(text, text), public.numeros_servicio(text),
  public.cuentas_por_aceptar(), public.responder_cuenta(uuid, boolean), public.borrar_cuenta() to authenticated;
