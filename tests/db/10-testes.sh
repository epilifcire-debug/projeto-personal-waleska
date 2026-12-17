# Casos de teste (carregado pelo run.sh). Cada grupo começa com o banco limpo de leads.
ANON="set role anon; set request.jwt.claim.sub = '';"
ADMIN="set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';"
ip() { echo "set request.headers = '{\"cf-connecting-ip\": \"$1\"}';"; }
limpar() { $P -c "delete from public.agendamentos; delete from public.leads; delete from public.eventos; delete from public.alunos; delete from private.tentativas_login;"; }
AMANHA="(select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '1 day 10 hours') at time zone 'America/Sao_Paulo')"
SERV="'00000000-0000-0000-0000-000000000051'"

echo "== Alunos automáticos (v1.5.0)"
limpar
$P -c "$ANON $(ip 10.0.0.1) insert into public.leads (nome, whatsapp, objetivo) values ('Maria Souza', '5579999990001', 'Emagrecimento')" >/dev/null
t "lead público vira aluno 'Sem pacote'" "select count(*) = 1 from alunos where celular = '5579999990001' and nome = 'Maria Souza' and objetivo = 'Emagrecimento' and vencimento is null"
$P -c "$ANON $(ip 10.0.0.2) insert into public.leads (nome, whatsapp, objetivo) values ('Maria S.', '5579999990001', 'Ganho de massa')" >/dev/null
t "mesmo WhatsApp não duplica o aluno e mantém o 1º objetivo" "select count(*) = 1 and min(objetivo) = 'Emagrecimento' and min(nome) = 'Maria Souza' from alunos where celular = '5579999990001'"
$P -c "$ANON $(ip 10.0.0.3) select public.pedir_agendamento($SERV, $AMANHA, 'João Lima', '5579999990002', null, 'Condicionamento', null)" >/dev/null
t "agendar pela página também cria o aluno" "select count(*) = 1 from alunos where celular = '5579999990002' and nome = 'João Lima'"
$P -c "$ANON $(ip 10.0.0.4) insert into public.leads (nome, whatsapp) values (' a', '5579999990003')" >/dev/null 2>&1
t "lead com nome curto entra mesmo sem virar aluno" "select (select count(*) from leads where whatsapp = '5579999990003') = 1 and (select count(*) from alunos where celular = '5579999990003') = 0"
t "visitante não lê alunos (CPF e celular)" "$ANON select count(*) = 0 from public.alunos"
erro "visitante não cadastra aluno" "row-level security" "$ANON insert into public.alunos (nome) values ('Invasor')"
t "admin lê os alunos" "$ADMIN select count(*) >= 2 from public.alunos"
$P -c "$ADMIN insert into public.alunos (nome, cpf, celular, vencimento) values ('Ana Paula', '52998224725', '5579988887777', current_date)" >/dev/null
erro "celular repetido: erro cita alunos_celular_uniq (tela mostra 'celular')" "alunos_celular_uniq" "$ADMIN insert into public.alunos (nome, celular) values ('Outra Ana', '5579988887777')"
erro "CPF repetido: erro cita alunos_cpf_key (tela mostra 'CPF')" "alunos_cpf_key" "$ADMIN insert into public.alunos (nome, cpf) values ('Outra Ana', '52998224725')"
erro "CPF fora do formato é recusado pelo banco" "alunos_cpf_check" "$ADMIN insert into public.alunos (nome, cpf) values ('Ana', '529.982.247-25')"
t "admin renova (+1 mês) e marca inativo" "$ADMIN update public.alunos set vencimento = vencimento + interval '1 month', ativo = false where cpf = '52998224725' returning not ativo"

echo "== Puxar leads antigos (alunos.sql de novo)"
limpar
$P -c "insert into public.leads (nome, whatsapp, criado_em) values ('Antigo', '5579911110001', now() - interval '2 days'), (' b', '5579911110002', now() - interval '2 days'), ('Antigo de novo', '5579911110001', now() - interval '1 day')" >/dev/null
$P -c "delete from public.alunos" >/dev/null
if $P -f "$SQL/alunos.sql" >/dev/null 2>"$D.err"; then ok=$((ok+1)); echo "ok    alunos.sql roda mesmo com lead antigo de nome curto"; else falha=$((falha+1)); echo "FALHA alunos.sql roda mesmo com lead antigo de nome curto -> $(grep -m1 ERROR "$D.err")"; fi
t "lead antigo vira aluno uma vez, com o nome mais recente" "select count(*) = 1 and min(nome) = 'Antigo de novo' from alunos where celular = '5579911110001'"

echo "== Login por usuário (v1.5.1 e v1.5.2)"
limpar
t "usuário + senha certa devolve o e-mail" "$ANON $(ip 1.1.1.1) select public.email_para_login('waleska', 'certa123') = 'waleska@login.local'"
t "senha errada não devolve o e-mail" "$ANON $(ip 1.1.1.1) select public.email_para_login('waleska', 'errada') is null"
t "e-mail + senha certa também funciona" "$ANON $(ip 1.1.1.1) select public.email_para_login('ERIC@teste.com', 'certa123') = 'eric@teste.com'"
$P -c "$ANON $(ip 1.1.1.1) select public.email_para_login('waleska', 'certa123')" >/dev/null
t "senha certa zera os erros daquele usuário naquele aparelho" "select count(*) = 0 from private.tentativas_login"
for i in 1 2 3 4 5; do $P -c "$ANON $(ip 2.2.2.2) select public.email_para_login(' Waleska ', 'errada$i')" >/dev/null 2>&1; done
erro "6ª tentativa no mesmo aparelho bloqueia (mesmo com senha certa)" "Muitas tentativas" "$ANON $(ip 2.2.2.2) select public.email_para_login('waleska', 'certa123')"
t "outro aparelho continua entrando" "$ANON $(ip 3.3.3.3) select public.email_para_login('waleska', 'certa123') = 'waleska@login.local'"
erro "visitante não lê a tabela de tentativas" "permission denied" "$ANON select * from private.tentativas_login"
t "usuário que não existe responde rápido (sem prender conexão do banco)" "$ANON $(ip 4.4.4.4) do \$\$ declare t0 timestamptz := clock_timestamp(); begin perform public.email_para_login('ninguem', 'x'); if clock_timestamp() - t0 > interval '300 ms' then raise exception 'lento: %', clock_timestamp() - t0; end if; end \$\$; select true"

echo "== Limites contra spam (v1.5.2)"
limpar
for i in 1 2 3; do $P -c "$ANON $(ip 5.5.5.$i) insert into public.leads (nome, whatsapp) values ('Teste', '5579900000001')" >/dev/null; done
erro "4º envio do mesmo número na hora é barrado" "Muitos pedidos" "$ANON $(ip 5.5.5.9) insert into public.leads (nome, whatsapp) values ('Teste', '5579900000001')"
for i in 1 2 3 4 5; do $P -c "$ANON $(ip 6.6.6.6) insert into public.leads (nome, whatsapp) values ('Teste', '557990000010$i')" >/dev/null; done
erro "6º envio do mesmo aparelho trocando de número é barrado" "Muitos pedidos" "$ANON $(ip 6.6.6.6) insert into public.leads (nome, whatsapp) values ('Teste', '5579900000109')"
t "outro aparelho envia normal" "$ANON $(ip 7.7.7.7) insert into public.leads (nome, whatsapp) values ('Teste', '5579900000201') returning true"
t "admin no painel não tem limite" "$ADMIN $(ip 6.6.6.6) insert into public.leads (nome, whatsapp) values ('Teste', '5579900000109') returning true"
t "guarda só o hash do IP, nunca o IP" "select bool_and(ip_hash ~ '^[0-9a-f]{64}$') and bool_and(ip_hash <> '6.6.6.6') from leads where ip_hash is not null"
$P -c "$ANON reset request.headers; insert into public.leads (nome, whatsapp) values ('Teste', '5579900000301')" >/dev/null
t "sem cabeçalho de IP o envio passa (ip_hash vazio)" "select ip_hash is null from leads where whatsapp = '5579900000301'"
$P -c "$ANON $(ip 8.8.8.8) insert into public.eventos (tipo) select 'visita' from generate_series(1, 130)" >/dev/null
t "visitas: no máximo 120 por aparelho em 10 min, o resto é ignorado sem erro" "select count(*) = 120 from eventos"
