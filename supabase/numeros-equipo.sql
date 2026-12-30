-- El WhatsApp que un líder anota en la ficha de otra persona queda para todo el equipo (30/12/2026).
-- No va en la ficha (esa la lee cualquiera con la app): queda en una tabla cerrada y solo sale por funciones.
-- Lo recibe una cuenta aceptada, de quienes están en un culto que viene. Si la persona tiene cuenta, manda su número.
create table if not exists public.cancionero_numeros (
  espacio text not null, persona text not null, numero text not null check (numero ~ '^[0-9]{10,15}$'),
  puso uuid, at timestamptz not null default now(), primary key (espacio, persona)
);
alter table public.cancionero_numeros enable row level security;
revoke all on public.cancionero_numeros from anon, authenticated;

create or replace function public.anotar_numero(p_persona text, p_numero text, p_espacio text default 'filadelfia')
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.cancionero_lider(p_espacio), false) then raise exception 'sin permiso' using errcode = '42501'; end if;
  if coalesce(p_numero, '') !~ '^[0-9]{10,15}$' then raise exception 'número no válido'; end if;
  if not exists (select 1 from public.cancionero_items where tipo = 'person' and id = p_persona and espacio = p_espacio and not deleted) then return false; end if;
  insert into public.cancionero_numeros (espacio, persona, numero, puso) values (p_espacio, p_persona, p_numero, auth.uid())
    on conflict (espacio, persona) do update set numero = excluded.numero, puso = excluded.puso, at = now();
  return true;
end $$;
revoke all on function public.anotar_numero(text, text, text) from public, anon;
grant execute on function public.anotar_numero(text, text, text) to authenticated;

create or replace function public.numeros_servicio(p_servicio text) returns jsonb language sql stable security definer set search_path = '' as $$
  with culto as (
    select i.espacio, case when jsonb_typeof(i.data->'team') = 'array' then i.data->'team' else '[]'::jsonb end as equipo
    from public.cancionero_items i
    where i.tipo = 'setlist' and i.id = p_servicio and not i.deleted and public.cancionero_aceptada(i.espacio)
      and i.data->>'date' >= to_char(now() at time zone 'America/Santiago' - interval '1 day', 'YYYY-MM-DD')
  ), todos as (
    select c.persona, c.numero, c.espacio, 1 as orden from public.cancionero_cuentas c where c.aprobada
    union all
    select n.persona, n.numero, n.espacio, 2 from public.cancionero_numeros n
  )
  select coalesce(jsonb_object_agg(x.persona, x.numero), '{}'::jsonb) from (
    select distinct on (t.persona) t.persona, t.numero from todos t join culto k on k.espacio = t.espacio
    -- fuera de Filadelfia todos están en todos los servicios; en Filadelfia, los convocados
    where k.espacio <> 'filadelfia' or exists (select 1 from jsonb_array_elements(k.equipo) e where e->>'pid' = t.persona)
    order by t.persona, t.orden
  ) x;
$$;
