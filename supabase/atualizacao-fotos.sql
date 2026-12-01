-- Corrige o envio de foto e capa pelo painel (rodar uma vez no SQL Editor).
-- Pode rodar mais de uma vez sem problema.

-- 1) As regras de acesso chamam funções do schema "private": quem está logado
--    precisa poder usá-las.
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.is_admin_master() to anon, authenticated;

-- 2) Storage: o envio precisa também de leitura e atualização para o admin.
drop policy if exists "admin le fotos" on storage.objects;
create policy "admin le fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (select private.is_admin()));

drop policy if exists "admin altera fotos" on storage.objects;
create policy "admin altera fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos' and (select private.is_admin()))
  with check (bucket_id = 'fotos' and (select private.is_admin()));

-- 3) Garante o bucket público de fotos
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do update set public = true;
