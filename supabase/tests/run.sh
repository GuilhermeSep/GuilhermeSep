#!/usr/bin/env bash
# Roda a migração + testes num banco Postgres local descartável.
# Uso: supabase/tests/run.sh   (precisa de psql e um Postgres local acessível)
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=felipex_test
dropdb --if-exists "$DB" && createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/01_security_test.sql
