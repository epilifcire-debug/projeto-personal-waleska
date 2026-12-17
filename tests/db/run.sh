#!/usr/bin/env bash
# Testes do banco num Postgres 16 local (nunca no Supabase de produção).
# Uso: bash tests/db/run.sh   (precisa do postgresql 16; como root, roda com o usuário postgres)
set -u
AQUI="$(cd "$(dirname "$0")" && pwd)"; SQL="$AQUI/../../supabase"
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=${PGDATA_TESTE:-/tmp/pg-waleska}; PORTA=${PORTA:-5546}
como() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
como "$PGBIN/pg_ctl" -D "$D" stop -m fast >/dev/null 2>&1; rm -rf "$D"; mkdir -p "$D"; [ "$(id -u)" = 0 ] && chown postgres "$D"
como "$PGBIN/initdb" -D "$D" -U postgres -A trust >/dev/null || exit 1
como "$PGBIN/pg_ctl" -D "$D" -o "-k /tmp -p $PORTA" -l "$D.log" start >/dev/null || exit 1
trap 'como "$PGBIN/pg_ctl" -D "$D" stop -m fast >/dev/null' EXIT
sleep 1
P="psql -h /tmp -p $PORTA -U postgres -X -q -v ON_ERROR_STOP=1"
$P -c "create database t" -d postgres && $P -d t -c "alter database t set search_path = public, extensions"
P="$P -d t"
carregar() { $P -f "$1" >/dev/null 2>"$D.err" || { echo "FALHOU ao rodar $(basename "$1"):"; cat "$D.err"; exit 1; }; }
carregar "$AQUI/00-supabase-stub.sql"
carregar "$SQL/schema.sql"; carregar "$SQL/protecao-envios.sql"; carregar "$SQL/seguranca.sql"
carregar "$SQL/alunos.sql"; carregar "$SQL/seguranca.sql"   # os dois podem rodar de novo
carregar "$AQUI/01-dados.sql"

ok=0; falha=0
# t "descrição" "sql que deve imprimir t"
t() { local r; r=$($P -tA -c "$2" 2>&1 | tail -1)
  if [ "$r" = "t" ]; then ok=$((ok+1)); echo "ok    $1"; else falha=$((falha+1)); echo "FALHA $1 -> $r"; fi; }
# erro "descrição" "padrão esperado na mensagem" "sql"
erro() { local r; r=$($P -tA -c "$3" 2>&1)
  if echo "$r" | grep -q "$2"; then ok=$((ok+1)); echo "ok    $1"; else falha=$((falha+1)); echo "FALHA $1 -> $r"; fi; }
. "$AQUI/10-testes.sh"
echo; echo "$ok passaram, $falha falharam"; [ "$falha" = 0 ]
