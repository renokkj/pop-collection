#!/usr/bin/env bash
# Prepara um PostgreSQL vazio parecido com o do Supabase para os testes do site:
# o que o Supabase já traz (papéis, auth, storage), o supabase/schema.sql do app e o usuário pop_api da API.
# É o mesmo preparo dos testes da API (backend/src/test/java/.../BancoDeTeste.java).
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... PGDATABASE=... SENHA_POP_API=... ./preparar-banco.sh
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
psql_() { PGOPTIONS="-c client_min_messages=warning" psql -v ON_ERROR_STOP=1 -q "$@"; }

psql_ -f "$raiz/backend/src/test/resources/supabase-simulado.sql"
psql_ -f "$raiz/supabase/schema.sql"
# o "postgres" do Supabase não é superuser: é dono das tabelas e pode criar usuários
psql_ <<SQL
create role dono_supabase nologin createrole;
grant create on database "$PGDATABASE" to dono_supabase;
do \$\$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I owner to dono_supabase', t.tablename);
  end loop;
end \$\$;
-- a função do 2FA também é do "postgres" no Supabase, que lê as tabelas de auth
alter function public.conta_com_2fa(uuid) owner to dono_supabase;
grant usage on schema auth to dono_supabase;
grant select on auth.mfa_factors to dono_supabase;
SQL
{ echo "set role dono_supabase;"; sed "s/'TROQUE-ESTA-SENHA';/'$SENHA_POP_API';/" "$raiz/supabase/api-usuario-pop_api.sql"; } | psql_
echo "Banco pronto."
