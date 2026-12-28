-- Líderes por área, disponibilidad, guías de voz, avisos al teléfono y respaldo semanal (28/12/2026).

-- 1. Líderes. «lider» sigue siendo el líder del ministerio; «area» nombra a los otros tres.
alter table public.cancionero_cuentas add column area text check (area in ('multimedia', 'musicos', 'voces'));

create function public.cancionero_principal() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and aprobada and lider);
$$;
create or replace function public.cancionero_lider() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and aprobada and (lider or area is not null));
$$;
create or replace function public.mi_cuenta() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('persona', persona, 'numero', numero, 'aprobada', aprobada, 'lider', lider, 'area', case when aprobada then area end) from public.cancionero_cuentas where usuario = auth.uid();
$$;
-- El cargo va con la persona: si la cuenta cambia de ficha, lo pierde.
create or replace function public.guardar_cuenta(p_persona text, p_numero text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  if p_numero !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and not deleted) then raise exception 'persona no encontrada'; end if;
  insert into public.cancionero_cuentas as c (usuario, persona, numero) values (auth.uid(), p_persona, p_numero)
    on conflict (usuario) do update set numero = excluded.numero, aprobada = c.lider or (c.aprobada and c.persona = excluded.persona),
      area = case when c.persona = excluded.persona then c.area end, persona = excluded.persona;
  return public.mi_cuenta();
end $$;
drop function public.cuentas_equipo();
create function public.cuentas_equipo() returns table (cuenta uuid, persona text, nombre text, lider boolean, area text) language sql stable security definer set search_path to '' as $$
  select c.usuario, c.persona, coalesce(i.data->>'name', 'Sin ficha'), c.lider, c.area from public.cancionero_cuentas c
  left join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where c.aprobada and public.cancionero_lider() order by c.creada limit 300;
$$;
-- Borrar cuentas y nombrar líderes: solo el líder del ministerio.
create or replace function public.quitar_cuenta(p_cuenta uuid) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.cancionero_principal() or p_cuenta = auth.uid() then return false; end if;
  delete from auth.users where id = p_cuenta and exists (select 1 from public.cancionero_cuentas where usuario = p_cuenta and not lider);
  return found;
end $$;
create function public.nombrar_lider(p_cuenta uuid, p_area text) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.cancionero_principal() or p_cuenta = auth.uid() then return false; end if;
  update public.cancionero_cuentas set area = nullif(p_area, '') where usuario = p_cuenta and aprobada and not lider;
  return found;
end $$;
-- Quién lidera cada cosa lo ve todo el equipo (sin correos ni números).
create function public.lideres() returns table (persona text, area text) language sql stable security definer set search_path to '' as $$
  select persona, case when lider then 'ministerio' else area end from public.cancionero_cuentas where aprobada and (lider or area is not null);
$$;
revoke execute on function public.cancionero_principal(), public.cuentas_equipo(), public.nombrar_lider(uuid, text), public.lideres() from public, anon, authenticated;
grant execute on function public.cuentas_equipo(), public.nombrar_lider(uuid, text) to authenticated;
grant execute on function public.lideres() to anon, authenticated;

-- 2. Disponibilidad: fechas y «si»/«no», dentro de la ficha. Sin motivos. Un teléfono antiguo (que no la manda) no la borra.
do $$
declare d text := pg_get_functiondef('public.subir_cancionero(jsonb)'::regprocedure);
begin
  d := replace(d, $a$      end if;
      continue when v_tipo = 'person' and (jsonb_typeof(v_data->'name')$a$, $b$        v_data := v_data || case
               when jsonb_typeof(x->'data'->'disp') = 'object' and pg_column_size(x->'data'->'disp') < 3000
                    and not exists (select 1 from jsonb_each(x->'data'->'disp') e where e.key !~ '^\d{4}-\d{2}-\d{2}$' or e.value not in ('"si"'::jsonb, '"no"'::jsonb))
                 then jsonb_build_object('disp', x->'data'->'disp')
               else coalesce((select jsonb_build_object('disp', c.data->'disp') from public.cancionero_items c where c.tipo = 'person' and c.id = v_id and c.data ? 'disp'), '{}'::jsonb)
             end;
      end if;
      continue when v_tipo = 'person' and (jsonb_typeof(v_data->'name')$b$);
  if position('''disp''' in d) = 0 then raise exception 'la función cambió: revisar a mano'; end if;
  execute d;
end $$;

-- 3. Guías de voz: audios cortos, solo agregar (como las partituras).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios', 'audios', true, 8388608, array['audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/wav'])
on conflict (id) do nothing;
create policy "audios: agregar" on storage.objects for insert to anon
  with check (bucket_id = 'audios' and name ~ '^[A-Za-z0-9_-]+\.(m4a|mp3|webm|ogg|wav)$');

-- 4. Avisos al teléfono. Las tablas no se leen desde la app: solo la función «avisar».
create table public.cancionero_push (endpoint text primary key, p256dh text not null, auth text not null, persona text not null, creada timestamptz not null default now());
create table public.cancionero_push_llaves (id int primary key default 1 check (id = 1), publica text not null, privada jsonb not null);
create table public.cancionero_avisos (servicio text not null, tipo text not null, enviado timestamptz not null default now(), primary key (servicio, tipo));
alter table public.cancionero_push enable row level security;
alter table public.cancionero_push_llaves enable row level security;
alter table public.cancionero_avisos enable row level security;
revoke all on public.cancionero_push, public.cancionero_push_llaves, public.cancionero_avisos from anon, authenticated;

create function public.push_suscribir(p_endpoint text, p_p256dh text, p_auth text, p_persona text) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  -- solo los servicios de avisos de Apple, Google, Mozilla y Microsoft
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000
     or length(p_p256dh) not between 60 and 120 or length(p_auth) not between 10 and 60 then return false; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and not deleted) then return false; end if;
  if (select count(*) from public.cancionero_push) >= 600 then return false; end if;
  insert into public.cancionero_push (endpoint, p256dh, auth, persona) values (p_endpoint, p_p256dh, p_auth, p_persona)
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, persona = excluded.persona;
  return true;
end $$;
create function public.push_quitar(p_endpoint text) returns boolean language plpgsql security definer set search_path to '' as $$
begin delete from public.cancionero_push where endpoint = p_endpoint; return found; end $$;
revoke execute on function public.push_suscribir(text, text, text, text), public.push_quitar(text) from public;
grant execute on function public.push_suscribir(text, text, text, text), public.push_quitar(text) to anon, authenticated;

-- 5. Respaldo semanal dentro de la base: se guardan las últimas 12 copias. Nadie las lee desde la app.
create table public.cancionero_respaldos (fecha timestamptz primary key default now(), datos jsonb not null);
alter table public.cancionero_respaldos enable row level security;
revoke all on public.cancionero_respaldos from anon, authenticated;
create function public.cancionero_respaldar() returns void language plpgsql security definer set search_path to '' as $$
begin
  insert into public.cancionero_respaldos (datos) select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from public.cancionero_items i;
  delete from public.cancionero_respaldos where fecha not in (select fecha from public.cancionero_respaldos order by fecha desc limit 12);
end $$;
revoke execute on function public.cancionero_respaldar() from public, anon, authenticated;
create extension if not exists pg_cron;
select cron.schedule('cancionero-respaldo-semanal', '17 7 * * 1', 'select public.cancionero_respaldar()');
select public.cancionero_respaldar();
