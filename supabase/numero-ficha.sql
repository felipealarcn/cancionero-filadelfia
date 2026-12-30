-- «Escribirle por WhatsApp» en la ficha (30/12/2026): el número de una persona del equipo,
-- solo para cuentas aceptadas. Vale el de su cuenta; si no tiene, el que anotó un líder.
create or replace function public.numero_persona(p_persona text, p_espacio text default 'filadelfia')
returns text language sql stable security definer set search_path = '' as $$
  select x.numero from (
    select c.numero, 1 as orden from public.cancionero_cuentas c where c.espacio = p_espacio and c.persona = p_persona and c.aprobada
    union all
    select n.numero, 2 from public.cancionero_numeros n where n.espacio = p_espacio and n.persona = p_persona
  ) x
  where public.cancionero_aceptada(p_espacio)
    and exists (select 1 from public.cancionero_items i where i.tipo = 'person' and i.id = p_persona and i.espacio = p_espacio and not i.deleted)
  order by x.orden limit 1;
$$;
revoke all on function public.numero_persona(text, text) from public, anon;
grant execute on function public.numero_persona(text, text) to authenticated;
