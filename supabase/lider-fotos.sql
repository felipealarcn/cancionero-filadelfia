-- Rol de líder y foto de perfil (28/12/2026).
alter table public.cancionero_cuentas add column lider boolean not null default false;
-- El líder es quien creó la primera cuenta aceptada.
update public.cancionero_cuentas set lider = true where usuario = (select usuario from public.cancionero_cuentas where aprobada order by creada limit 1);

create function public.cancionero_lider() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.cancionero_cuentas where usuario = auth.uid() and aprobada and lider);
$$;
create or replace function public.mi_cuenta() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('persona', persona, 'numero', numero, 'aprobada', aprobada, 'lider', lider) from public.cancionero_cuentas where usuario = auth.uid();
$$;
-- El líder no pierde su acceso al cambiar de ficha (nadie más podría aceptarlo).
create or replace function public.guardar_cuenta(p_persona text, p_numero text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  if p_numero !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and not deleted) then raise exception 'persona no encontrada'; end if;
  insert into public.cancionero_cuentas as c (usuario, persona, numero) values (auth.uid(), p_persona, p_numero)
    on conflict (usuario) do update set numero = excluded.numero, aprobada = c.lider or (c.aprobada and c.persona = excluded.persona), persona = excluded.persona;
  return public.mi_cuenta();
end $$;
create or replace function public.cuentas_por_aceptar() returns table (cuenta uuid, persona text, nombre text) language sql stable security definer set search_path to '' as $$
  select c.usuario, c.persona, i.data->>'name' from public.cancionero_cuentas c
  join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where not c.aprobada and public.cancionero_lider() order by c.creada limit 50;
$$;
create or replace function public.responder_cuenta(p_cuenta uuid, p_si boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.cancionero_lider() then return false; end if;
  if not p_si then delete from public.cancionero_cuentas where usuario = p_cuenta and not aprobada; return found; end if;
  update public.cancionero_cuentas set aprobada = true where usuario = p_cuenta and not aprobada; return found;
exception when unique_violation then return false; -- esa persona ya tiene su cuenta
end $$;
-- Solo para el líder: quiénes tienen cuenta, y borrar una (por ejemplo, si olvidó la contraseña).
create function public.cuentas_equipo() returns table (cuenta uuid, persona text, nombre text, lider boolean) language sql stable security definer set search_path to '' as $$
  select c.usuario, c.persona, coalesce(i.data->>'name', 'Sin ficha'), c.lider from public.cancionero_cuentas c
  left join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where c.aprobada and public.cancionero_lider() order by c.creada limit 300;
$$;
create function public.quitar_cuenta(p_cuenta uuid) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.cancionero_lider() or p_cuenta = auth.uid() then return false; end if;
  delete from auth.users where id = p_cuenta and exists (select 1 from public.cancionero_cuentas where usuario = p_cuenta and not lider);
  return found;
end $$;
revoke execute on function public.cancionero_lider(), public.cuentas_equipo(), public.quitar_cuenta(uuid) from public, anon, authenticated;
grant execute on function public.cuentas_equipo(), public.quitar_cuenta(uuid) to authenticated;

-- La foto: una imagen chica dentro de la ficha. Un teléfono con la versión anterior (que no la manda) no la borra; '' la quita.
do $$
declare d text := pg_get_functiondef('public.subir_cancionero(jsonb)'::regprocedure);
begin
  d := replace(d, $a$if v_tipo = 'person' then v_data := jsonb_build_object('id', v_data->'id', 'name', v_data->'name', 'roles', v_data->'roles'); end if;$a$,
$b$if v_tipo = 'person' then
        v_data := jsonb_build_object('id', v_data->'id', 'name', v_data->'name', 'roles', v_data->'roles')
          || case
               when jsonb_typeof(x->'data'->'foto') = 'string' and (x->'data'->>'foto' = '' or (length(x->'data'->>'foto') <= 60000 and x->'data'->>'foto' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))
                 then jsonb_build_object('foto', x->'data'->'foto')
               else coalesce((select jsonb_build_object('foto', c.data->'foto') from public.cancionero_items c where c.tipo = 'person' and c.id = v_id and c.data ? 'foto'), '{}'::jsonb)
             end;
      end if;$b$);
  d := replace(d, 'pg_column_size(v_data) > 4000)', 'pg_column_size(v_data) > 66000)');
  if position('66000' in d) = 0 or position('''foto''' in d) = 0 then raise exception 'la función cambió: revisar a mano'; end if;
  execute d;
end $$;
