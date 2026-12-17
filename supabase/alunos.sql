-- Alunos e vencimento do pacote de treinos (rodar uma vez no SQL Editor).
-- Pode rodar de novo sem problema. Só admins veem e editam (dados pessoais: CPF e celular).
create table if not exists public.alunos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (length(trim(nome)) between 2 and 120),
  cpf         text unique check (cpf ~ '^[0-9]{11}$'),
  celular     text check (celular ~ '^[0-9]{10,13}$'),
  vencimento  date not null,
  observacao  text check (length(observacao) <= 500),
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
create index if not exists alunos_vencimento_idx on public.alunos (ativo, vencimento);

alter table public.alunos enable row level security;
drop policy if exists "admin alunos" on public.alunos;
create policy "admin alunos" on public.alunos
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
