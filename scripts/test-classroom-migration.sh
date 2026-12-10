#!/usr/bin/env bash
set -euo pipefail
name="alh_classroom_test_$RANDOM"
createdb "$name"
trap 'dropdb --if-exists "$name" >/dev/null 2>&1 || true' EXIT
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
do $$begin if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role;end if;if not exists(select 1 from pg_roles where rolname='anon') then create role anon;end if;if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated;end if;end$$;
SQL
psql "$name" -v ON_ERROR_STOP=1 -q -f supabase/migrations/003_classroom.sql
# Apply twice: additive/idempotent classroom migration.
psql "$name" -v ON_ERROR_STOP=1 -q -f supabase/migrations/003_classroom.sql
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
insert into public.classroom_records(id,kind,data) values('00000000-0000-4000-8000-000000000001','session','{"answers":[]}');
do $$begin
if not public.classroom_compare_swap('00000000-0000-4000-8000-000000000001',0,'{"answers":[1]}',repeat('a',64)) then raise exception 'First CAS failed';end if;
if public.classroom_compare_swap('00000000-0000-4000-8000-000000000001',0,'{"answers":[2]}',repeat('a',64)) then raise exception 'Stale write was accepted';end if;
if (select data->'answers' from public.classroom_records limit 1)<>'[1]'::jsonb then raise exception 'Answer overwritten';end if;
if (select public from storage.buckets where id='classroom-materials') then raise exception 'Public bucket';end if;
if has_table_privilege('anon','public.classroom_records','SELECT') or has_table_privilege('authenticated','public.classroom_records','SELECT') then raise exception 'Browser role has access';end if;
if has_function_privilege('anon','public.classroom_compare_swap(uuid,bigint,jsonb,text)','EXECUTE') then raise exception 'Anon RPC access';end if;
end$$;
SQL
printf 'Classroom migration passed: repeat application, stale-write rejection, private bucket, browser-role denial.\n'
