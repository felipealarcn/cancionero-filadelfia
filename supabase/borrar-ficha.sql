-- «Borrar también mi ficha» al eliminar la cuenta (30/12/2026). Los cultos pasados quedan con «Antiguo integrante».
create or replace function public.borrar_mi_ficha(p_espacio text default 'filadelfia') returns boolean language plpgsql security definer set search_path = '' as $$
declare v_id text; v_ahora bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  select persona into v_id from public.cancionero_cuentas where usuario = auth.uid() and espacio = p_espacio;
  if v_id is null then return false; end if;
  -- Otra cuenta aprobada con la misma ficha: no se toca.
  if exists (select 1 from public.cancionero_cuentas where persona = v_id and espacio = p_espacio and aprobada and usuario <> auth.uid()) then return false; end if;
  -- Quien todavía no está aceptado no puede borrar una ficha: cualquiera puede decir que es otra persona.
  if not public.cancionero_aceptada(p_espacio) then return false; end if;
  update public.cancionero_items c
    set data = jsonb_build_object('id', c.id, 'name', 'Antiguo integrante', 'roles', '[]'::jsonb, 'foto', '', 'disp', '{}'::jsonb),
        updated_at = greatest(v_ahora, c.updated_at + 1), seq = nextval('public.cancionero_seq'), guardado = now()
    where c.tipo = 'person' and c.id = v_id and c.espacio = p_espacio;
  delete from public.cancionero_historial where tipo = 'person' and id = v_id;
  delete from public.cancionero_numeros where espacio = p_espacio and persona = v_id;
  delete from public.cancionero_push where persona = v_id;
  return true;
end $$;
revoke all on function public.borrar_mi_ficha(text) from public, anon;
grant execute on function public.borrar_mi_ficha(text) to authenticated;
