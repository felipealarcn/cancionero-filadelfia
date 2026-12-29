-- En Filadelfia (el ministerio) solo el administrador de la app decide quién entra y quién sale (28/12/2026).
-- En los otros espacios (Campamento) siguen decidiendo sus líderes.
create or replace function public.cuentas_por_aceptar(p_espacio text default 'filadelfia') returns table(cuenta uuid, persona text, nombre text) language sql stable security definer set search_path = '' as $$
  select c.usuario, c.persona, i.data->>'name' from public.cancionero_cuentas c
  join public.cancionero_items i on i.tipo = 'person' and i.id = c.persona and not i.deleted
  where c.espacio = p_espacio and not c.aprobada
    and (public.cancionero_es_admin() or (p_espacio <> 'filadelfia' and public.cancionero_lider(p_espacio))) order by c.creada limit 50;
$$;

create or replace function public.responder_cuenta(p_cuenta uuid, p_si boolean, p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not (public.cancionero_es_admin() or (p_espacio <> 'filadelfia' and public.cancionero_lider(p_espacio))) then return false; end if;
  if not p_si then delete from public.cancionero_cuentas where usuario = p_cuenta and espacio = p_espacio and not aprobada; return found; end if;
  update public.cancionero_cuentas set aprobada = true where usuario = p_cuenta and espacio = p_espacio and not aprobada; return found;
exception when unique_violation then return false;
end $$;

create or replace function public.quitar_cuenta(p_cuenta uuid, p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not (public.cancionero_es_admin() or (p_espacio <> 'filadelfia' and public.cancionero_principal(p_espacio))) or p_cuenta = auth.uid() then return false; end if;
  if exists (select 1 from public.cancionero_admin where usuario = p_cuenta) then return false; end if;
  delete from public.cancionero_cuentas where usuario = p_cuenta and espacio = p_espacio and (not lider or public.cancionero_es_admin());
  if not found then return false; end if;
  -- Si no pertenece a nada más, se borran también su correo y su contraseña.
  delete from auth.users where id = p_cuenta and not exists (select 1 from public.cancionero_cuentas where usuario = p_cuenta);
  return true;
end $$;
