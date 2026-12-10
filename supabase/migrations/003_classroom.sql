-- Additive storage for the single-administrator classroom. Existing quizzes remain untouched.
create table if not exists public.classroom_records (
 id uuid primary key, kind text not null check (kind in ('course','session','material')),
 data jsonb not null check (jsonb_typeof(data)='object'), revision bigint not null default 0,
 invite_hash text unique check (invite_hash is null or length(invite_hash)=64),
 created_at timestamptz not null default now()
);
create index if not exists classroom_records_kind_created on public.classroom_records(kind,created_at desc);
alter table public.classroom_records enable row level security;
revoke all on public.classroom_records from anon,authenticated;
grant select,insert,update,delete on public.classroom_records to service_role;
create or replace function public.classroom_compare_swap(p_id uuid,p_revision bigint,p_data jsonb,p_invite_hash text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.classroom_records set data=p_data,revision=revision+1,invite_hash=p_invite_hash
 where id=p_id and revision=p_revision;
 return found;
end $$;
revoke all on function public.classroom_compare_swap(uuid,bigint,jsonb,text) from public,anon,authenticated;
grant execute on function public.classroom_compare_swap(uuid,bigint,jsonb,text) to service_role;
-- Deliberately private. No browser-role policy: all access passes through authenticated server routes.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('classroom-materials','classroom-materials',false,3145728,array['application/pdf'])
on conflict(id) do update set public=false,file_size_limit=3145728,allowed_mime_types=array['application/pdf'];
