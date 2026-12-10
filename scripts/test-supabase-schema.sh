#!/usr/bin/env bash
set -euo pipefail
name="alh_full_schema_test_$RANDOM"
createdb "$name"
trap 'dropdb --if-exists "$name" >/dev/null 2>&1 || true' EXIT
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
do $$begin if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role;end if;if not exists(select 1 from pg_roles where rolname='anon') then create role anon;end if;if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated;end if;end$$;
SQL
for migration in supabase/migrations/001_initial.sql supabase/migrations/002_alhorizon_live.sql supabase/migrations/003_classroom.sql supabase/migrations/004_explicit_api_grants.sql; do
 psql "$name" -v ON_ERROR_STOP=1 -q -f "$migration"
done
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
do $$begin
 if not has_table_privilege('service_role','public.live_quizzes','SELECT,INSERT,UPDATE') then raise exception 'Missing service grants';end if;
 if not has_table_privilege('service_role','public.admin_profiles','SELECT') then raise exception 'Missing profile grant';end if;
 if has_table_privilege('anon','public.classroom_records','SELECT') then raise exception 'Private records exposed';end if;
 if (select public from storage.buckets where id='classroom-materials') then raise exception 'Public PDF bucket';end if;
end$$;
SQL
printf 'Full migrations 001-004 and explicit API grants passed on local PostgreSQL.\n'
