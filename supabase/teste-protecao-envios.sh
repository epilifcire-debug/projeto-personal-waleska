# Testa protecao-envios.sql num Postgres local (precisa do postgresql instalado; não rodar como root).
set -e; PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=/tmp/pgt; rm -rf $D; $PGBIN/initdb -D $D -U postgres -A trust >/dev/null; $PGBIN/pg_ctl -D $D -o "-k /tmp -p 5544" -l /tmp/pgt.log start >/dev/null; sleep 2
P="psql -h /tmp -p 5544 -U postgres -v ON_ERROR_STOP=1 -q"
$P <<'E'
create schema auth; create schema private;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
create function private.is_admin() returns boolean language sql as $$ select current_setting('t.admin', true) = 'on' $$;
create type public.status_lead as enum ('novo','contatado');
create type public.status_agend as enum ('pendente','confirmado','cancelado');
create table public.leads (id serial primary key, nome text, whatsapp text, objetivo text, utm_source text, status public.status_lead default 'novo', criado_em timestamptz default now());
create table public.agendamentos (id serial primary key, whatsapp text, periodo tstzrange, status public.status_agend default 'pendente');
E
$P -f "$(dirname "$0")/protecao-envios.sql"; $P -f "$(dirname "$0")/protecao-envios.sql"
t(){ if $P -c "$1" 2>/tmp/pgerr; then echo "ok   $2"; else echo "BLOQ $2 ($(grep -o 'Muitos pedidos\|violates[^"]*"[^"]*"' /tmp/pgerr | head -1))"; fi; }
for i in 1 2 3 4; do t "insert into leads(nome,whatsapp) values('a','79999990001')" "lead $i mesmo número"; done
t "insert into leads(nome,whatsapp,objetivo) values('a','79999990002',repeat('x',61))" "objetivo 61 chars"
t "set t.uid='00000000-0000-0000-0000-000000000001'; set t.admin='on'; insert into leads(nome,whatsapp) values('a','79999990001')" "admin passa"
for i in 1 2 3; do t "insert into agendamentos(whatsapp,periodo) values('7900', tstzrange(now()+interval '$i day', now()+interval '$i day 1 hour'))" "agend pendente $i"; done
$P -c "insert into leads(nome,whatsapp,criado_em) select 'b', (80000000000+g)::text, now() - interval '20 minutes' from generate_series(1,50) g"
t "insert into leads(nome,whatsapp) values('a','79999990098')" "50 antigos nao contam"
$P -c "insert into leads(nome,whatsapp,criado_em) select 'b', (90000000000+g)::text, now() from generate_series(1,34) g"
t "insert into leads(nome,whatsapp) values('a','79999990099')" "global (40 em 10min)"
$PGBIN/pg_ctl -D $D stop >/dev/null
