-- Partituras: depósito de archivos (lectura pública, solo agregar) y tipo 'score' en la base compartida.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partituras', 'partituras', true, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "partituras: agregar" on storage.objects for insert to anon
  with check (bucket_id = 'partituras' and name ~ '^[A-Za-z0-9_-]+\.(pdf|jpg|png)$');

alter table public.cancionero_items drop constraint cancionero_items_tipo_check;
alter table public.cancionero_items add constraint cancionero_items_tipo_check check (tipo in ('song', 'setlist', 'score'));

-- La función es la misma de antes, aceptando además 'score'.
do $$
declare d text := pg_get_functiondef('public.subir_cancionero(jsonb)'::regprocedure);
begin
  d := replace(d, $a$v_tipo not in ('song','setlist')$a$, $b$v_tipo not in ('song','setlist','score')$b$);
  d := replace(d, $a$      continue when v_tipo = 'setlist' and$a$, $b$      continue when v_tipo = 'score' and (jsonb_typeof(v_data->'title') is distinct from 'string'
        or coalesce(v_data->>'path', '') !~ '^[A-Za-z0-9_-]+\.(pdf|jpg|png)$');
      continue when v_tipo = 'setlist' and$b$);
  if position($c$'score' and$c$ in d) = 0 or position($c$'setlist','score'$c$ in d) = 0 then raise exception 'la función cambió: revisar a mano'; end if;
  execute d;
end $$;
