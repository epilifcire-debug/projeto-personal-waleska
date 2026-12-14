-- Limpa os testes de horários para a Waleska começar do zero.
-- Rodar no SQL Editor do Supabase do projeto. Não mexe em perfil, serviços,
-- links, depoimentos nem nos usuários.

-- 1) Ver o que existe antes de apagar
select 'disponibilidade' as tabela, count(*) from public.disponibilidade
union all select 'bloqueios (folgas)', count(*) from public.bloqueios
union all select 'agendamentos', count(*) from public.agendamentos
union all select 'leads', count(*) from public.leads
union all select 'academias', count(*) from public.academias;

-- 2) Apaga as janelas de atendimento e as folgas de teste
delete from public.bloqueios;
delete from public.disponibilidade;

-- 3) (Opcional) Apaga também os agendamentos e interessados de teste.
--    Só rode se ainda não houver aluno de verdade marcado.
-- delete from public.agendamentos;
-- delete from public.leads;
-- delete from public.eventos;   -- zera visitas/cliques do resumo de 30 dias
