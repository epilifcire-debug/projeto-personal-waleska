-- Usuários de teste (senha "certa123") e um serviço online com horário todo dia
insert into auth.users (id, email, encrypted_password) values
  ('00000000-0000-0000-0000-00000000000a', 'waleska@login.local', extensions.crypt('certa123', extensions.gen_salt('bf'))),
  ('00000000-0000-0000-0000-00000000000e', 'eric@teste.com',      extensions.crypt('certa123', extensions.gen_salt('bf')));
insert into public.usuarios (id, username, email, nome, papel) values
  ('00000000-0000-0000-0000-00000000000a', 'waleska', null, 'Waleska', 'admin'),
  ('00000000-0000-0000-0000-00000000000e', 'eric', 'eric@teste.com', 'Eric', 'admin_master');
insert into public.servicos (id, titulo, modalidade, agendavel, duracao_min)
values ('00000000-0000-0000-0000-000000000051', 'Consultoria online', 'online', true, 60);
insert into public.disponibilidade (tipo, dia_semana, hora_inicio, hora_fim)
select 'online', d, '06:00', '22:00' from generate_series(0, 6) d;
