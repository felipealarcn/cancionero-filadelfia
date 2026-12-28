-- Canciones entre Filadelfia y el Campamento (28/12/2026).
-- 1) Lo que se agrega en el campamento queda siempre también en la iglesia. La copia de la iglesia sigue los cambios
--    del campamento (la letra suele llegar después) hasta que alguien la edita o la borra en la iglesia.
-- 2) De la iglesia al campamento pasa solo lo que elige el administrador.
select public.cancionero_respaldar();

create function public.cancionero_titulo(t text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(btrim(coalesce(t, ''))), 'áéíóúü', 'aeiouu');
$$;

create function public.cancionero_espejo_campamento() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id text := 'ig-' || new.id; v_titulo text := public.cancionero_titulo(new.data->>'title');
  v_copia public.cancionero_items%rowtype; v_data jsonb; v_repetida boolean;
begin
  -- lo que vino de la iglesia no se devuelve
  if new.deleted or v_titulo = '' or new.id like 'cp-%' or new.data ? 'copiadaDe' then return null; end if;
  select * into v_copia from public.cancionero_items c where c.tipo = 'song' and c.id = v_id;
  if found and (v_copia.data->>'espejo') is distinct from v_copia.updated_at::text then return null; end if; -- la iglesia ya la hizo suya
  v_repetida := exists (select 1 from public.cancionero_items c where c.tipo = 'song' and c.espacio = 'filadelfia' and c.id <> v_id
    and not c.deleted and public.cancionero_titulo(c.data->>'title') = v_titulo);
  v_data := new.data || jsonb_build_object('id', v_id, 'espejo', new.updated_at, 'delCampamento', true);
  if v_copia.id is null then
    if not v_repetida then
      insert into public.cancionero_items (tipo, id, data, updated_at, deleted, seq, espacio)
        values ('song', v_id, v_data, new.updated_at, false, nextval('public.cancionero_seq'), 'filadelfia');
    end if;
  else
    update public.cancionero_items set data = v_data, updated_at = new.updated_at, deleted = v_repetida,
      seq = nextval('public.cancionero_seq'), guardado = now() where tipo = 'song' and id = v_id;
  end if;
  return null;
end $$;
revoke all on function public.cancionero_espejo_campamento() from public, anon, authenticated;

create trigger cancionero_espejo after insert or update on public.cancionero_items
  for each row when (new.tipo = 'song' and new.espacio = 'campamento') execute function public.cancionero_espejo_campamento();

-- Copiar de la iglesia a otro espacio. Devuelve cuántas pasaron (las que ya están allá, por título, se saltan).
create function public.cancionero_copiar_canciones(p_ids text[], p_destino text) returns integer language plpgsql security definer set search_path = '' as $$
declare v record; v_id text; v_ts bigint := (extract(epoch from now()) * 1000)::bigint; n integer := 0;
begin
  if not public.cancionero_es_admin() then raise exception 'solo el administrador' using errcode = '42501'; end if;
  if p_destino = 'filadelfia' or not exists (select 1 from public.cancionero_espacios where id = p_destino) then raise exception 'espacio no válido'; end if;
  for v in select id, data from public.cancionero_items where tipo = 'song' and espacio = 'filadelfia' and not deleted and id = any(p_ids[1:300]) loop
    continue when exists (select 1 from public.cancionero_items c where c.tipo = 'song' and c.espacio = p_destino and not c.deleted
      and public.cancionero_titulo(c.data->>'title') = public.cancionero_titulo(v.data->>'title'));
    v_id := 'cp-' || p_destino || '-' || v.id;
    insert into public.cancionero_items (tipo, id, data, updated_at, deleted, seq, espacio)
      values ('song', v_id, (v.data - 'espejo' - 'delCampamento') || jsonb_build_object('id', v_id, 'copiadaDe', v.id), v_ts, false, nextval('public.cancionero_seq'), p_destino)
      on conflict (tipo, id) do update set data = excluded.data, updated_at = excluded.updated_at, deleted = false, seq = excluded.seq, guardado = now();
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.cancionero_copiar_canciones(text[], text) from public, anon;
grant execute on function public.cancionero_copiar_canciones(text[], text) to authenticated;

-- Las que ya estaban en el campamento.
update public.cancionero_items set data = data where tipo = 'song' and espacio = 'campamento';
