-- =====================================================================
-- LIMPAR — apaga tudo o que qualquer versão do schema deste projeto criou,
-- para rodar o schema.sql de novo do zero.
-- ATENÇÃO: apaga os dados dessas tabelas (perfil, serviços, leads, agenda...).
-- Não mexe em auth.users (os logins continuam) nem no bucket "fotos".
-- =====================================================================

drop view if exists public.resumo_30d;
drop table if exists private.tentativas_login;

drop table if exists
  public.alunos, public.agendamentos, public.bloqueios, public.disponibilidade, public.academias,
  public.eventos, public.leads, public.depoimentos, public.links, public.servicos,
  public.usuarios, public.perfil, public.personais
cascade;

-- Funções (todas as assinaturas que já existiram)
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public'  and p.proname in ('email_para_login', 'horarios_livres', 'pedir_agendamento'))
       or (n.nspname = 'private' and p.proname in ('touch_atualizado_em', 'is_admin', 'is_admin_master',
                                                    'meu_personal_id', 'servico_presencial', 'aluno_do_lead',
                                                    'ip_hash', 'limite_leads', 'limite_agendamentos', 'limite_eventos'))
  loop
    execute format('drop function if exists %s cascade', f.sig);
  end loop;
end $$;

drop type if exists
  public.papel_usuario, public.modalidade_serv, public.periodicidade, public.status_lead,
  public.tipo_evento, public.status_agend, public.tipo_atend
cascade;

-- Políticas antigas do bucket de fotos
drop policy if exists "dono envia fotos"  on storage.objects;
drop policy if exists "dono altera fotos" on storage.objects;
drop policy if exists "dono apaga fotos"  on storage.objects;
drop policy if exists "admin envia fotos"  on storage.objects;
drop policy if exists "admin altera fotos" on storage.objects;
drop policy if exists "admin apaga fotos"  on storage.objects;
drop policy if exists "admin le fotos"     on storage.objects;
