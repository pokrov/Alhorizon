#!/usr/bin/env bash
set -euo pipefail
name="alh_live_schema_test_$RANDOM"
createdb "$name"
cleanup(){ dropdb --if-exists "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create table public.admin_profiles(id uuid primary key references auth.users(id),role text);
create function public.is_admin() returns boolean language sql stable as $$select false$$;
do $$begin if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;end$$;
SQL
psql "$name" -v ON_ERROR_STOP=1 -q -f supabase/migrations/002_alhorizon_live.sql
psql "$name" -v ON_ERROR_STOP=1 -q <<'SQL'
insert into auth.users(id) values('00000000-0000-4000-8000-000000000001');
insert into public.live_quizzes(id,owner_id,title,questions,status) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Migration test','[{"type":"single","text":"Question?","options":["Yes","No"],"correct":0,"points":100,"seconds":30}]','published');
insert into public.live_sessions(id,quiz_id,owner_id,title,code) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Migration test','ABC123');
insert into public.live_participants(id,session_id,name,token_hash) values('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','Participant A',repeat('a',64));
select public.live_control_session('00000000-0000-4000-8000-000000000003','start');
select public.live_submit_answer('00000000-0000-4000-8000-000000000003',repeat('a',64),'{"optionIndex":0}'::jsonb);
do $$begin perform public.live_submit_answer('00000000-0000-4000-8000-000000000003',repeat('a',64),'{"optionIndex":0}'::jsonb);raise exception 'Duplicate was accepted';exception when others then if sqlerrm<>'LIVE_DUPLICATE' then raise;end if;end$$;
do $$begin if (select score from public.live_participants where name='Participant A')<>100 then raise exception 'Score incorrect';end if;end$$;
select public.live_control_session('00000000-0000-4000-8000-000000000003','reveal');
SQL
printf 'Supabase migration and atomic RPC smoke test passed.\n'
