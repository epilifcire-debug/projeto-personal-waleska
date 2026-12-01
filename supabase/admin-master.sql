-- 1) Em Supabase > Authentication > Users > Add user, crie:
--    Eric     → e-mail: eric@login.local (ou o seu e-mail real), senha à sua escolha, "Auto Confirm User" ligado
--    Waleska  → e-mail: waleska@login.local (ou o e-mail dela),   senha à escolha,      "Auto Confirm User" ligado
--    (Login aceita nome de usuário OU e-mail; quem não tem e-mail usa <usuario>@login.local)
-- 2) Rode este SQL trocando os e-mails se usou outros:

-- Eric — Administrador Master (acesso total, inclusive usuários)
insert into public.usuarios (id, username, email, nome, papel)
select id, 'eric', email, 'Eric', 'admin_master'
from auth.users where email = 'eric@login.local'
on conflict (id) do update set papel = 'admin_master';

-- Waleska — Admin (página, agenda, horários e leads)
insert into public.usuarios (id, username, email, nome, papel)
select id, 'waleska', email, 'Waleska', 'admin'
from auth.users where email = 'waleska@login.local'
on conflict (id) do nothing;
