-- Alunos e vencimento do pacote de treinos (rodar no SQL Editor).
-- Pode rodar de novo sem problema (também atualiza quem já rodou a versão anterior).
-- Só admins veem e editam (dados pessoais: CPF e celular).
create table if not exists public.alunos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (length(trim(nome)) between 2 and 120),
  cpf         text unique check (cpf ~ '^[0-9]{11}$'),
  celular     text check (celular ~ '^[0-9]{10,13}$'),
  vencimento  date,                       -- vazio = ainda não fechou pacote
  objetivo    text,
  observacao  text check (length(observacao) <= 500),
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
alter table public.alunos add column if not exists objetivo text;
alter table public.alunos alter column vencimento drop not null;
create index if not exists alunos_vencimento_idx on public.alunos (ativo, vencimento);
-- um aluno por WhatsApp: é por ele que o agendamento acha o cadastro
create unique index if not exists alunos_celular_uniq on public.alunos (celular) where celular is not null;

alter table public.alunos enable row level security;
drop policy if exists "admin alunos" on public.alunos;
create policy "admin alunos" on public.alunos
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Quem escolhe horário (ou deixa contato) vira aluno "sem pacote" automaticamente
create or replace function private.aluno_do_lead()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.alunos (nome, celular, objetivo)
  values (new.nome, new.whatsapp, new.objetivo)
  on conflict (celular) where celular is not null
  do update set objetivo = coalesce(public.alunos.objetivo, excluded.objetivo);
  return new;
exception when others then
  return new;  -- nunca impede o agendamento por causa do cadastro do aluno
end $$;

drop trigger if exists trg_aluno_do_lead on public.leads;
create trigger trg_aluno_do_lead after insert on public.leads
for each row execute function private.aluno_do_lead();

-- Puxa quem já agendou antes desta versão
insert into public.alunos (nome, celular, objetivo)
select distinct on (whatsapp) trim(nome), whatsapp, objetivo
from public.leads
where length(trim(nome)) between 2 and 120   -- lead antigo com nome curto não derruba o script
order by whatsapp, criado_em desc
on conflict (celular) where celular is not null do nothing;
