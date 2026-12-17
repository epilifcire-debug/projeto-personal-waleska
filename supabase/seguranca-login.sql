-- Login por nome de usuário sem expor o e-mail (rodar uma vez no SQL Editor; pode repetir).
-- Antes: qualquer pessoa podia chamar email_para_login('waleska') e ver o e-mail dela.
-- Agora: o e-mail só volta quando a senha confere; errar espera 1 segundo (freio contra robô).
drop function if exists public.email_para_login(text);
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
  if v_email is null then perform pg_sleep(1); end if;
  return v_email;
end $$;
revoke all on function public.email_para_login(text, text) from public;
grant execute on function public.email_para_login(text, text) to anon, authenticated;
