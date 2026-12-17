-- Segurança dos envios públicos e do login (rodar no SQL Editor; pode repetir).
-- Rodar DEPOIS do protecao-envios.sql. Substitui o seguranca-login.sql.
create extension if not exists pgcrypto with schema extensions;

-- IP de quem chamou (o Supabase repassa no cabeçalho). Guardamos só o hash, nunca o IP.
create or replace function private.ip_hash() returns text
language sql stable security definer set search_path = '' as $$
  select case when ip = '' then null else encode(extensions.digest(ip, 'sha256'), 'hex') end
  from (select trim(split_part(coalesce(
          nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
          nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ''), ',', 1)) as ip) h;
$$;

alter table public.leads   add column if not exists ip_hash text;
alter table public.eventos add column if not exists ip_hash text;
create index if not exists leads_ip_criado   on public.leads (ip_hash, criado_em desc);
create index if not exists eventos_ip_criado on public.eventos (ip_hash, criado_em desc);

-- 1) Leads e agendamentos: limite por número E por aparelho (IP)
create or replace function private.limite_leads() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ip_hash := private.ip_hash();
  if auth.uid() is not null and private.is_admin() then return new; end if;
  -- mesmo número: até 3 envios por hora
  if (select count(*) from public.leads
      where whatsapp = new.whatsapp and criado_em > now() - interval '1 hour') >= 3 then
    raise exception 'Muitos pedidos' using errcode = 'P0001';
  end if;
  -- mesmo aparelho/rede, trocando de número: até 5 envios por hora
  if new.ip_hash is not null and (select count(*) from public.leads
      where ip_hash = new.ip_hash and criado_em > now() - interval '1 hour') >= 5 then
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

-- 2) Visitas/cliques: no máximo 120 por aparelho em 10 minutos (o excesso é ignorado sem erro)
create or replace function private.limite_eventos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ip_hash := private.ip_hash();
  if new.ip_hash is not null and (select count(*) from public.eventos
      where ip_hash = new.ip_hash and criado_em > now() - interval '10 minutes') >= 120 then
    return null;
  end if;
  return new;
end $$;

drop trigger if exists eventos_limite on public.eventos;
create trigger eventos_limite before insert on public.eventos
  for each row execute function private.limite_eventos();

-- 3) Login por usuário: o e-mail só volta com a senha certa; 5 erros em 15 min
--    bloqueiam aquele usuário naquele aparelho por 15 min (de outro aparelho continua entrando).
create table if not exists private.tentativas_login (
  chave     text not null,
  criado_em timestamptz not null default now()
);
create index if not exists tentativas_login_chave on private.tentativas_login (chave, criado_em desc);

drop function if exists public.email_para_login(text);
create or replace function public.email_para_login(p_login text, p_senha text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text;
  v_chave text := lower(trim(coalesce(p_login, ''))) || '|' || coalesce(private.ip_hash(), 'sem-ip');
begin
  delete from private.tentativas_login where criado_em < now() - interval '1 day';
  if (select count(*) from private.tentativas_login
      where chave = v_chave and criado_em > now() - interval '15 minutes') >= 5 then
    raise exception 'Muitas tentativas' using errcode = 'P0001';
  end if;

  select u.email::text into v_email
  from auth.users u
  join public.usuarios p on p.id = u.id
  where (lower(p.username::text) = lower(trim(p_login)) or lower(p.email::text) = lower(trim(p_login)))
    and u.encrypted_password = extensions.crypt(p_senha, u.encrypted_password)
  limit 1;

  -- sem pg_sleep: a espera prendia uma conexão do banco por 1 s a cada chamada e deixava
  -- qualquer um travar o site com nomes inventados; o bloqueio de 5 tentativas já segura a força bruta.
  if v_email is null then
    insert into private.tentativas_login (chave) values (v_chave);
  else
    delete from private.tentativas_login where chave = v_chave;
  end if;
  return v_email;
end $$;
revoke all on function public.email_para_login(text, text) from public;
grant execute on function public.email_para_login(text, text) to anon, authenticated;
