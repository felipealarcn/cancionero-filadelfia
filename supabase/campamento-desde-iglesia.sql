-- Lo que se cambia en una canción de Filadelfia cambia también en la del campamento (28/12/2026).
-- Son la misma canción si una salió de la otra o si tienen el mismo título. Manda lo último de la iglesia;
-- borrar en la iglesia no borra en el campamento.
select public.cancionero_respaldar();

create function public.cancionero_contenido(d jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(d) e
  where e.key in ('title','artist','key','keyOk','bpm','time','language','link','notes','tags','sections','arrangements','defaultArr','videos','tildesNo','dur');
$$;

create function public.cancionero_pasar_a_campamento(p_id text, p_titulo_antes text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare f public.cancionero_items%rowtype; c record; v_ts bigint; v_data jsonb; v_partes jsonb; v_quitadas jsonb; n integer := 0;
begin
  select * into f from public.cancionero_items i where i.tipo = 'song' and i.id = p_id and i.espacio = 'filadelfia' and not i.deleted;
  if not found or public.cancionero_titulo(f.data->>'title') = '' then return 0; end if;
  for c in select * from public.cancionero_items i where i.tipo = 'song' and i.espacio = 'campamento' and not i.deleted
    and ('ig-' || i.id = f.id or i.data->>'copiadaDe' = f.id
      or public.cancionero_titulo(i.data->>'title') in (public.cancionero_titulo(f.data->>'title'), public.cancionero_titulo(p_titulo_antes)))
  loop
    continue when public.cancionero_contenido(c.data) = public.cancionero_contenido(f.data);
    v_ts := greatest((extract(epoch from now()) * 1000)::bigint, c.updated_at + 1);
    -- con hora nueva y con las quitadas anotadas, un teléfono con la copia vieja no la trae de vuelta
    select coalesce(jsonb_agg(s.value || jsonb_build_object('at', v_ts) order by s.ordinality), '[]'::jsonb) into v_partes
      from jsonb_array_elements(f.data->'sections') with ordinality s;
    select coalesce(c.data->'partesQuitadas', '{}'::jsonb) || coalesce(jsonb_object_agg(s.value->>'id', v_ts), '{}'::jsonb) into v_quitadas
      from jsonb_array_elements(c.data->'sections') s
      where not exists (select 1 from jsonb_array_elements(f.data->'sections') x where x.value->>'id' = s.value->>'id');
    v_data := (c.data - array['videos','tildesNo','notes','link','artist','tags','keyOk','dur']) || public.cancionero_contenido(f.data)
      || jsonb_build_object('sections', v_partes, 'partesQuitadas', v_quitadas, 'updatedAt', v_ts,
        'datosAt', coalesce(c.data->'datosAt', '{}'::jsonb) || (select jsonb_object_agg(k, v_ts) from jsonb_object_keys(public.cancionero_contenido(f.data) - 'sections' - 'arrangements') k));
    update public.cancionero_items set data = v_data, updated_at = v_ts, seq = nextval('public.cancionero_seq'), guardado = now()
      where tipo = 'song' and id = c.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.cancionero_iglesia_a_campamento() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- solo cambios hechos en la iglesia: no lo que acaba de llegar desde el campamento
  if pg_trigger_depth() > 1 or public.cancionero_contenido(new.data) = public.cancionero_contenido(old.data) then return null; end if;
  perform public.cancionero_pasar_a_campamento(new.id, old.data->>'title');
  return null;
end $$;

revoke all on function public.cancionero_contenido(jsonb), public.cancionero_pasar_a_campamento(text, text), public.cancionero_iglesia_a_campamento() from public, anon, authenticated;

create trigger cancionero_iglesia_campamento after update on public.cancionero_items
  for each row when (new.tipo = 'song' and new.espacio = 'filadelfia' and not new.deleted) execute function public.cancionero_iglesia_a_campamento();

-- Las que ya se habían cambiado en la iglesia.
select public.cancionero_pasar_a_campamento(f.id) from public.cancionero_items f
  where f.tipo = 'song' and f.espacio = 'filadelfia' and not f.deleted and (f.data->>'espejo') is distinct from f.updated_at::text
  and exists (select 1 from public.cancionero_items c where c.tipo = 'song' and c.espacio = 'campamento' and not c.deleted
    and ('ig-' || c.id = f.id or c.data->>'copiadaDe' = f.id) and f.updated_at > c.updated_at);
