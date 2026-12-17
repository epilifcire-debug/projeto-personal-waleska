-- Proteção contra spam nos envios da página pública (rodar uma vez no SQL Editor; pode repetir).
-- Vale para os dois caminhos: lead direto e pedir_agendamento (que também grava um lead).
-- Admin logado no painel não tem limite.
-- ATENÇÃO: depois deste arquivo, rode o seguranca.sql de novo. Ele troca o limite daqui por um
-- que também conta por aparelho (IP); rodar só este arquivo volta o limite antigo.

-- 1) Tamanho máximo dos campos que ainda não tinham limite
alter table public.leads drop constraint if exists leads_objetivo_tamanho;
alter table public.leads add constraint leads_objetivo_tamanho check (length(objetivo) <= 60) not valid;
alter table public.leads drop constraint if exists leads_utm_tamanho;
alter table public.leads add constraint leads_utm_tamanho check (length(utm_source) <= 100) not valid;

create index if not exists leads_whatsapp_criado on public.leads (whatsapp, criado_em desc);
create index if not exists leads_criado on public.leads (criado_em desc);
create index if not exists agendamentos_whatsapp on public.agendamentos (whatsapp);

-- 2) Limite de envios
-- shortcut: não limita por IP (o banco não guarda IP); se aparecer robô trocando de número, mover o envio para uma Edge Function com limite por IP.
create or replace function private.limite_leads() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and private.is_admin() then return new; end if;
  -- mesmo número: até 3 envios por hora
  if (select count(*) from public.leads
      where whatsapp = new.whatsapp and criado_em > now() - interval '1 hour') >= 3 then
    raise exception 'Muitos pedidos' using errcode = 'P0001';
  end if;
  -- todo mundo junto: até 40 envios em 10 minutos (freio contra robô)
  if (select count(*) from public.leads where criado_em > now() - interval '10 minutes') >= 40 then
    raise exception 'Muitos pedidos' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists leads_limite on public.leads;
create trigger leads_limite before insert on public.leads
  for each row execute function private.limite_leads();

-- mesmo número: no máximo 2 horários pendentes no futuro (impede travar a agenda da Waleska)
create or replace function private.limite_agendamentos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and private.is_admin() then return new; end if;
  if (select count(*) from public.agendamentos
      where whatsapp = new.whatsapp and status = 'pendente' and upper(periodo) > now()) >= 2 then
    raise exception 'Muitos pedidos' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists agendamentos_limite on public.agendamentos;
create trigger agendamentos_limite before insert on public.agendamentos
  for each row execute function private.limite_agendamentos();
