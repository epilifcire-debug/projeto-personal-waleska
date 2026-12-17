-- =====================================================================
-- Link-in-Bio da Personal — schema Supabase (Postgres)
-- Projeto exclusivo de UMA personal trainer: site do link na bio do
-- Instagram com apresentação, foto, serviços (online / presencial),
-- depoimentos, links extras e captura de interessados (leads).
-- =====================================================================

create extension if not exists citext with schema extensions;
create extension if not exists btree_gist with schema extensions;

create schema if not exists private;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.papel_usuario   as enum ('admin_master', 'admin');
create type public.modalidade_serv as enum ('online', 'presencial_individual', 'presencial_grupo', 'consultoria', 'outro');
create type public.periodicidade   as enum ('avulso', 'semanal', 'mensal', 'trimestral', 'semestral', 'anual');
create type public.status_lead     as enum ('novo', 'contatado', 'fechado', 'perdido');
create type public.tipo_atend     as enum ('online', 'presencial');
create type public.status_agend    as enum ('pendente', 'confirmado', 'recusado', 'cancelado', 'realizado', 'faltou');
create type public.tipo_evento     as enum ('visita', 'clique_servico', 'clique_link', 'clique_whatsapp', 'envio_lead');

-- ---------------------------------------------------------------------
-- Perfil (linha única: os dados da página dela)
-- ---------------------------------------------------------------------
create table public.perfil (
  id            smallint primary key default 1 check (id = 1),  -- garante uma linha só
  nome          text   not null,
  titulo        text,                       -- ex.: "Personal Trainer • Emagrecimento e Hipertrofia"
  cref          text,
  bio           text,
  foto_url      text,
  capa_url      text,
  whatsapp      text check (whatsapp ~ '^[0-9]{10,13}$'),  -- só dígitos, com DDI/DDD
  instagram     text,
  cidade        text,
  mensagem_whatsapp text default 'Olá! Vim pelo Instagram e quero saber mais sobre seus serviços.',
  tema          jsonb  not null default '{}'::jsonb,       -- cores/preset ColorBends
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Usuários do painel (login por username OU e-mail)
-- admin_master = Eric | admin = a personal
-- ---------------------------------------------------------------------
create table public.usuarios (
  id        uuid primary key references auth.users (id) on delete cascade,
  username  citext not null unique check (username ~ '^[a-z0-9._]{3,30}$'),
  email     citext unique,                  -- opcional no cadastro
  nome      text   not null,
  papel     public.papel_usuario not null default 'admin',
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Serviços
-- ---------------------------------------------------------------------
create table public.servicos (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null,
  modalidade     public.modalidade_serv not null,
  descricao      text,
  beneficios     text[] not null default '{}',
  preco_centavos integer check (preco_centavos >= 0),  -- null = "sob consulta"
  periodicidade  public.periodicidade not null default 'mensal',
  agendavel      boolean not null default true,   -- aluno marca dia/horário (online por vídeo e presencial)
  duracao_min    smallint not null default 60 check (duracao_min between 15 and 240),
  destaque       boolean not null default false,
  ordem          smallint not null default 0,
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);
create index on public.servicos (ativo, ordem);

-- ---------------------------------------------------------------------
-- Links extras (YouTube, e-book, app de treino...)
-- ---------------------------------------------------------------------
create table public.links (
  id     uuid primary key default gen_random_uuid(),
  rotulo text not null,
  url    text not null check (url ~* '^https?://'),
  icone  text,
  ordem  smallint not null default 0,
  ativo  boolean not null default true
);
create index on public.links (ativo, ordem);

-- ---------------------------------------------------------------------
-- Depoimentos / resultados de alunos (cadastrados por ela)
-- ---------------------------------------------------------------------
create table public.depoimentos (
  id         uuid primary key default gen_random_uuid(),
  nome_aluno text not null,
  texto      text not null,
  foto_url   text,
  autorizado boolean not null default false,  -- aluno autorizou a publicação
  ordem      smallint not null default 0,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);
create index on public.depoimentos (ativo, ordem);

-- ---------------------------------------------------------------------
-- Leads: aluno clica no serviço e deixa o contato
-- ---------------------------------------------------------------------
create table public.leads (
  id          uuid primary key default gen_random_uuid(),
  servico_id  uuid references public.servicos (id) on delete set null,
  nome        text not null check (length(nome) between 2 and 120),
  whatsapp    text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  objetivo    text,                          -- emagrecer, hipertrofia, condicionamento...
  mensagem    text check (length(mensagem) <= 1000),
  status      public.status_lead not null default 'novo',
  observacoes text,
  utm_source  text,
  criado_em   timestamptz not null default now()
);
create index on public.leads (status, criado_em desc);
create index on public.leads (servico_id);

-- ---------------------------------------------------------------------
-- Eventos leves (visitas e cliques) para o painel
-- ---------------------------------------------------------------------
create table public.eventos (
  id        bigint generated always as identity primary key,
  tipo      public.tipo_evento not null,
  ref_id    uuid,                            -- servico_id ou link_id
  criado_em timestamptz not null default now()
);
create index on public.eventos (criado_em desc);

-- ---------------------------------------------------------------------
-- atualizado_em automático
-- ---------------------------------------------------------------------
create or replace function private.touch_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;

create trigger trg_perfil_touch before update on public.perfil
for each row execute function private.touch_atualizado_em();

-- ---------------------------------------------------------------------
-- Helpers de permissão
-- ---------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuarios where id = (select auth.uid()));
$$;

create or replace function private.is_admin_master()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuarios
                 where id = (select auth.uid()) and papel = 'admin_master');
$$;

-- As policies chamam essas funções: quem acessa precisa de USAGE no schema
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.is_admin_master() to anon, authenticated;

-- Login por username: devolve o e-mail de login do Auth.
-- Usuários sem e-mail são criados no Auth como <username>@login.local
create or replace function public.email_para_login(p_login text, p_senha text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_email text;
begin
  select u.email::text into v_email
  from auth.users u
  join public.usuarios p on p.id = u.id
  where (lower(p.username::text) = lower(trim(p_login)) or lower(p.email::text) = lower(trim(p_login)))
    and u.encrypted_password = extensions.crypt(p_senha, u.encrypted_password)
  limit 1;
  -- o bloqueio de tentativas fica no seguranca.sql (rodar depois deste arquivo)
  return v_email;
end $$;
revoke all on function public.email_para_login(text, text) from public;
grant execute on function public.email_para_login(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.perfil      enable row level security;
alter table public.usuarios    enable row level security;
alter table public.servicos    enable row level security;
alter table public.links       enable row level security;
alter table public.depoimentos enable row level security;
alter table public.leads       enable row level security;
alter table public.eventos     enable row level security;

-- Página pública
create policy "publico le perfil" on public.perfil
  for select to anon, authenticated using (true);
create policy "publico le servicos ativos" on public.servicos
  for select to anon, authenticated using (ativo or (select private.is_admin()));
create policy "publico le links ativos" on public.links
  for select to anon, authenticated using (ativo or (select private.is_admin()));
create policy "publico le depoimentos autorizados" on public.depoimentos
  for select to anon, authenticated using ((ativo and autorizado) or (select private.is_admin()));

-- Visitante envia lead e registra evento (só insere, nunca lê)
create policy "publico envia lead" on public.leads
  for insert to anon, authenticated
  with check (status = 'novo' and observacoes is null);
create policy "publico registra evento" on public.eventos
  for insert to anon, authenticated with check (true);

-- Painel: admins (ela e Eric) gerenciam o conteúdo
create policy "admin edita perfil" on public.perfil
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin servicos" on public.servicos
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin links" on public.links
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin depoimentos" on public.depoimentos
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin le leads" on public.leads
  for select to authenticated using ((select private.is_admin()));
create policy "admin atualiza leads" on public.leads
  for update to authenticated using ((select private.is_admin()));
create policy "admin apaga leads" on public.leads
  for delete to authenticated using ((select private.is_admin()));
create policy "admin le eventos" on public.eventos
  for select to authenticated using ((select private.is_admin()));

-- Usuários: cada um vê a si mesmo; só o admin master cria/edita
create policy "usuario le a si mesmo ou master" on public.usuarios
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin_master()));
create policy "master gerencia usuarios" on public.usuarios
  for all to authenticated
  using ((select private.is_admin_master()))
  with check ((select private.is_admin_master()));

-- ---------------------------------------------------------------------
-- Painel: resumo dos últimos 30 dias
-- ---------------------------------------------------------------------
create or replace view public.resumo_30d with (security_invoker = true) as
select
  count(*) filter (where tipo = 'visita')          as visitas,
  count(*) filter (where tipo = 'clique_servico')  as cliques_servico,
  count(*) filter (where tipo = 'clique_whatsapp') as cliques_whatsapp,
  count(*) filter (where tipo = 'envio_lead')      as leads
from public.eventos
where criado_em >= now() - interval '30 days';

-- ---------------------------------------------------------------------
-- Storage: fotos (perfil, capa, depoimentos)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

create policy "admin envia fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (select private.is_admin()));
create policy "admin le fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (select private.is_admin()));
create policy "admin altera fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos' and (select private.is_admin()))
  with check (bucket_id = 'fotos' and (select private.is_admin()));
create policy "admin apaga fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (select private.is_admin()));


-- =====================================================================
-- AGENDA DOS TREINOS PRESENCIAIS
-- =====================================================================

-- Academias onde ela atende presencialmente (ex.: unidades Smart Fit)
create table public.academias (
  id       uuid primary key default gen_random_uuid(),
  nome     text not null,
  endereco text,
  maps_url text check (maps_url ~* '^https?://'),
  ordem    smallint not null default 0,
  ativo    boolean not null default true
);

-- Janelas de atendimento da semana, separadas por tipo (0 = domingo ... 6 = sábado)
--   tipo 'online'     → horários para consultoria online (vídeo no WhatsApp)
--   tipo 'presencial' → horários para treino individual presencial;
--                       academia_id preenchido = naquela janela só naquela academia,
--                       vazio = em qualquer academia cadastrada
-- Ex.: online seg–sex 12:00–14:00 | presencial seg–sáb 06:00–09:00
create table public.disponibilidade (
  id          uuid primary key default gen_random_uuid(),
  tipo        public.tipo_atend not null,
  dia_semana  smallint not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fim    time not null check (hora_fim > hora_inicio),
  academia_id uuid references public.academias (id) on delete cascade,
  ativo       boolean not null default true,
  check (tipo = 'presencial' or academia_id is null)
);
create index on public.disponibilidade (tipo, dia_semana) where ativo;
create index on public.disponibilidade (academia_id);

-- Folgas / bloqueios (dia inteiro ou um intervalo)
create table public.bloqueios (
  id      uuid primary key default gen_random_uuid(),
  periodo tstzrange not null,
  motivo  text
);
create index on public.bloqueios using gist (periodo);

-- Agendamentos pedidos pelos alunos
create table public.agendamentos (
  id          uuid primary key default gen_random_uuid(),
  servico_id  uuid not null references public.servicos (id) on delete restrict,
  lead_id     uuid references public.leads (id) on delete set null,
  nome        text not null check (length(nome) between 2 and 120),
  whatsapp    text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  periodo     tstzrange not null check (not isempty(periodo)),
  academia_id uuid references public.academias (id) on delete restrict,  -- null = online (vídeo WhatsApp)
  status      public.status_agend not null default 'pendente',
  observacoes text,
  criado_em   timestamptz not null default now(),
  -- nunca dois treinos ativos no mesmo horário
  constraint agendamentos_sem_conflito exclude using gist (periodo with &&)
    where (status in ('pendente', 'confirmado'))
);
create index on public.agendamentos (servico_id);
create index on public.agendamentos (lead_id);
create index on public.agendamentos (academia_id);
create index on public.agendamentos (status, lower(periodo));

-- Online x presencial: pela modalidade do serviço
create or replace function private.servico_presencial(p_servico uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select modalidade in ('presencial_individual', 'presencial_grupo')
  from public.servicos where id = p_servico;
$$;

-- Horários livres de um dia (usado pela página).
-- Usa só as janelas do tipo do serviço (online ou presencial).
-- Presencial: passe a academia escolhida. Online: p_academia = null.
-- A agenda é uma só: um horário ocupado (online ou presencial) some para tudo.
create or replace function public.horarios_livres(p_dia date, p_servico uuid, p_academia uuid default null)
returns table (inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path = '' as $$
  with s as (
    select make_interval(mins => sv.duracao_min) as dur,
           sv.modalidade in ('presencial_individual', 'presencial_grupo') as presencial
    from public.servicos sv where sv.id = p_servico and sv.ativo and sv.agendavel
  ),
  slots as (
    select distinct g as inicio, g + s.dur as fim
    from public.disponibilidade d, s,
    lateral generate_series(
      (p_dia + d.hora_inicio) at time zone 'America/Sao_Paulo',
      (p_dia + d.hora_fim)    at time zone 'America/Sao_Paulo' - s.dur,
      s.dur) g
    where d.ativo and d.dia_semana = extract(dow from p_dia)
      and case when s.presencial
            then d.tipo = 'presencial'
                 and p_academia is not null
                 and exists (select 1 from public.academias a where a.id = p_academia and a.ativo)
                 and (d.academia_id is null or d.academia_id = p_academia)
            else d.tipo = 'online' end
  )
  select sl.inicio, sl.fim from slots sl
  where sl.inicio > now()
    and not exists (select 1 from public.agendamentos a
                    where a.status in ('pendente', 'confirmado')
                      and a.periodo && tstzrange(sl.inicio, sl.fim))
    and not exists (select 1 from public.bloqueios b
                    where b.periodo && tstzrange(sl.inicio, sl.fim))
  order by sl.inicio;
$$;
grant execute on function public.horarios_livres(date, uuid, uuid) to anon, authenticated;

-- Pedido de agendamento pelo aluno: valida horário (e academia, se presencial)
-- e cria lead + agendamento
create or replace function public.pedir_agendamento(
  p_servico uuid, p_inicio timestamptz, p_nome text, p_whatsapp text,
  p_academia uuid default null, p_objetivo text default null, p_mensagem text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_presencial boolean := private.servico_presencial(p_servico);
  v_academia   uuid := case when v_presencial then p_academia end;
  v_fim  timestamptz;
  v_lead uuid;
  v_id   uuid;
begin
  if v_presencial and p_academia is null then
    raise exception 'Escolha a academia' using errcode = 'P0001';
  end if;

  select h.fim into v_fim
  from public.horarios_livres((p_inicio at time zone 'America/Sao_Paulo')::date, p_servico, v_academia) h
  where h.inicio = p_inicio;
  if v_fim is null then
    raise exception 'Horário indisponível' using errcode = 'P0001';
  end if;

  insert into public.leads (servico_id, nome, whatsapp, objetivo, mensagem)
  values (p_servico, p_nome, p_whatsapp, p_objetivo, p_mensagem)
  returning id into v_lead;

  insert into public.agendamentos (servico_id, lead_id, nome, whatsapp, periodo, academia_id)
  values (p_servico, v_lead, p_nome, p_whatsapp, tstzrange(p_inicio, v_fim), v_academia)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.pedir_agendamento(uuid, timestamptz, text, text, uuid, text, text) from public;
grant execute on function public.pedir_agendamento(uuid, timestamptz, text, text, uuid, text, text) to anon, authenticated;

alter table public.academias       enable row level security;
alter table public.disponibilidade enable row level security;
alter table public.bloqueios       enable row level security;
alter table public.agendamentos    enable row level security;

create policy "publico le academias" on public.academias
  for select to anon, authenticated using (ativo or (select private.is_admin()));
create policy "admin academias" on public.academias
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "publico le disponibilidade" on public.disponibilidade
  for select to anon, authenticated using (ativo or (select private.is_admin()));
create policy "admin disponibilidade" on public.disponibilidade
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin bloqueios" on public.bloqueios
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
-- Aluno só agenda pela função pedir_agendamento (não lê nem insere direto)
create policy "admin agendamentos" on public.agendamentos
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- =====================================================================
-- ALUNOS (vencimento do pacote) — mesmo conteúdo de supabase/alunos.sql
-- =====================================================================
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

-- ---------------------------------------------------------------------
-- Linha inicial do perfil (editar depois pelo painel)
-- ---------------------------------------------------------------------
insert into public.perfil (id, nome, titulo) values (1, 'Waleska Melo', 'Personal Trainer')
on conflict (id) do nothing;

-- Usuários (Eric admin master + Waleska): ver supabase/admin-master.sql
