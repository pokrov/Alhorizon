-- Alhorizon Live production storage. Apply after 001_initial.sql.
-- All participant mutations go through server routes with the service role.
create table public.live_organizations(
  id uuid primary key default gen_random_uuid(),name text not null check(length(name) between 2 and 160),created_at timestamptz not null default now()
);
create table public.live_memberships(
  organization_id uuid not null references public.live_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check(role in ('organization_admin','trainer')),
  created_at timestamptz not null default now(),primary key(organization_id,user_id)
);
create index live_memberships_user_idx on public.live_memberships(user_id);
create table public.live_quizzes(
  id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),organization_id uuid references public.live_organizations(id),
  title text not null default '',description text not null default '',topic text not null default '',audience text not null default '',
  language text not null default 'fr' check(language in ('fr','ar','en')),
  questions jsonb not null default '[]'::jsonb check(jsonb_typeof(questions)='array'),
  status text not null default 'draft' check(status in ('draft','published','archived')),
  created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index live_quizzes_owner_idx on public.live_quizzes(owner_id,created_at desc);
create index live_quizzes_org_idx on public.live_quizzes(organization_id,created_at desc);
create table public.live_sessions(
  id uuid primary key default gen_random_uuid(),quiz_id uuid not null references public.live_quizzes(id),owner_id uuid not null references auth.users(id),
  organization_id uuid references public.live_organizations(id),title text not null,code text not null unique check(code ~ '^[A-Z0-9]{6}$'),
  state text not null default 'lobby' check(state in ('draft','lobby','active_question','question_locked','results','leaderboard','completed')),
  question_index integer not null default -1,deadline timestamptz,created_at timestamptz not null default now(),ended_at timestamptz
);
create index live_sessions_owner_idx on public.live_sessions(owner_id,created_at desc);
create index live_sessions_org_idx on public.live_sessions(organization_id,created_at desc);
create table public.live_participants(
  id uuid primary key default gen_random_uuid(),session_id uuid not null references public.live_sessions(id) on delete cascade,
  name text not null check(length(name) between 2 and 40),token_hash text not null unique check(length(token_hash)=64),
  score integer not null default 0 check(score>=0),joined_at timestamptz not null default now(),unique(session_id,name)
);
create index live_participants_session_idx on public.live_participants(session_id);
create table public.live_answers(
  id uuid primary key default gen_random_uuid(),session_id uuid not null references public.live_sessions(id) on delete cascade,
  participant_id uuid not null references public.live_participants(id) on delete cascade,
  question_index integer not null check(question_index>=0),option_index integer not null,
  payload jsonb,approved boolean default true,elapsed_ms integer not null check(elapsed_ms>=0),points integer not null check(points>=0),
  created_at timestamptz not null default now(),unique(session_id,participant_id,question_index)
);
create index live_answers_question_idx on public.live_answers(session_id,question_index);
create table public.live_audit(
  id bigint generated always as identity primary key,actor_id uuid,session_id uuid references public.live_sessions(id) on delete set null,
  action text not null,detail jsonb not null default '{}'::jsonb,created_at timestamptz not null default now()
);
create index live_audit_session_idx on public.live_audit(session_id,created_at desc);

alter table public.live_organizations enable row level security;
alter table public.live_memberships enable row level security;
alter table public.live_quizzes enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_participants enable row level security;
alter table public.live_answers enable row level security;
alter table public.live_audit enable row level security;
create policy live_memberships_self on public.live_memberships for select to authenticated using(user_id=(select auth.uid()) or public.is_admin());
create policy live_org_admin_read on public.live_organizations for select to authenticated using(public.is_admin() or exists(select 1 from public.live_memberships m where m.organization_id=id and m.user_id=(select auth.uid())));
create policy live_quizzes_read on public.live_quizzes for select to authenticated using(public.is_admin() or owner_id=(select auth.uid()) or exists(select 1 from public.live_memberships m where m.organization_id=organization_id and m.user_id=(select auth.uid())));
create policy live_quizzes_write on public.live_quizzes for all to authenticated using(public.is_admin() or owner_id=(select auth.uid())) with check(public.is_admin() or owner_id=(select auth.uid()));
-- Session, participant, answer, and audit tables are intentionally inaccessible to browser Data API roles.
-- Server routes authenticate trainers or participant cookies, then use the service role.

create function public.live_control_session(p_session_id uuid,p_action text)
returns public.live_sessions language plpgsql security invoker set search_path = '' as $$
declare s public.live_sessions%rowtype;q jsonb;next_state text;next_index integer;seconds integer;
begin
  select * into s from public.live_sessions where id=p_session_id for update;
  if not found then raise exception 'LIVE_NOT_FOUND'; end if;
  select questions into q from public.live_quizzes where id=s.quiz_id;
  next_index:=s.question_index;
  if p_action in ('start','next') then
    if not ((p_action='start' and s.state='lobby') or (p_action='next' and s.state in ('results','leaderboard'))) then raise exception 'LIVE_INVALID_TRANSITION'; end if;
    next_index:=next_index+1;
    if next_index>=jsonb_array_length(q) then raise exception 'LIVE_QUIZ_FINISHED'; end if;
    seconds:=greatest(10,least(300,coalesce((q->next_index->>'seconds')::integer,30)));
    update public.live_sessions set state='active_question',question_index=next_index,deadline=clock_timestamp()+make_interval(secs=>seconds) where id=p_session_id returning * into s;
  elsif p_action='lock' and s.state='active_question' then
    update public.live_sessions set state='question_locked',deadline=null where id=p_session_id returning * into s;
  elsif p_action='reveal' and s.state in ('active_question','question_locked') then
    update public.live_sessions set state='results',deadline=null where id=p_session_id returning * into s;
  elsif p_action='leaderboard' and s.state='results' then
    update public.live_sessions set state='leaderboard' where id=p_session_id returning * into s;
  elsif p_action='end' and s.state<>'completed' then
    update public.live_sessions set state='completed',deadline=null,ended_at=clock_timestamp() where id=p_session_id returning * into s;
  else raise exception 'LIVE_INVALID_TRANSITION';
  end if;
  insert into public.live_audit(actor_id,session_id,action) values(s.owner_id,p_session_id,p_action);
  return s;
end $$;

create function public.live_submit_answer(p_session_id uuid,p_token_hash text,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s public.live_sessions%rowtype;p public.live_participants%rowtype;q jsonb;kind text;selected integer[];correct integer[];ordered integer[];text_value text;numeric_value numeric;option_index integer:=-1;awarded_points integer:=0;elapsed integer;hits integer;misses integer;points integer;
begin
  select * into s from public.live_sessions where id=p_session_id for update;
  if not found then raise exception 'LIVE_NOT_FOUND'; end if;
  select * into p from public.live_participants where session_id=p_session_id and token_hash=p_token_hash;
  if not found then raise exception 'LIVE_UNAUTHORIZED'; end if;
  if s.state<>'active_question' or s.deadline is null or clock_timestamp()>s.deadline then raise exception 'LIVE_CLOSED'; end if;
  select questions->s.question_index into q from public.live_quizzes where id=s.quiz_id;
  kind:=q->>'type';points:=coalesce((q->>'points')::integer,1000);
  if exists(select 1 from public.live_answers where session_id=p_session_id and participant_id=p.id and question_index=s.question_index) then raise exception 'LIVE_DUPLICATE'; end if;
  if kind in ('single','true_false','poll') then
    option_index:=(p_payload->>'optionIndex')::integer;
    if option_index is null or option_index<0 or option_index>=jsonb_array_length(q->'options') then raise exception 'LIVE_BAD_ANSWER'; end if;
    if kind<>'poll' and option_index=(q->>'correct')::integer then awarded_points:=points; end if;
  elsif kind='multiple' then
    if jsonb_typeof(p_payload->'selections')<>'array' then raise exception 'LIVE_BAD_ANSWER'; end if;
    select array_agg(value::integer) into selected from jsonb_array_elements_text(p_payload->'selections') value;
    select array_agg(value::integer) into correct from jsonb_array_elements_text(q->'correctAnswers') value;
    if coalesce(array_length(selected,1),0)=0 or exists(select 1 from unnest(selected) x where x<0 or x>=jsonb_array_length(q->'options')) or (select count(distinct x) from unnest(selected) x)<>array_length(selected,1) then raise exception 'LIVE_BAD_ANSWER'; end if;
    select count(*) into hits from unnest(selected) x where x=any(correct);
    misses:=array_length(selected,1)-hits;
    if coalesce((q->>'partialScoring')::boolean,false) then awarded_points:=round(points*greatest(0,hits-misses)::numeric/greatest(1,array_length(correct,1)))::integer;
    elsif hits=array_length(correct,1) and misses=0 then awarded_points:=points;end if;
  elsif kind in ('word_cloud','open_text') then
    text_value:=btrim(regexp_replace(coalesce(p_payload->>'text',''),'\s+',' ','g'));
    if length(text_value)<1 or length(text_value)>(case when kind='word_cloud' then 80 else 2000 end) then raise exception 'LIVE_BAD_ANSWER'; end if;
    p_payload:=jsonb_build_object('text',text_value);
  elsif kind='rating' then
    numeric_value:=(p_payload->>'value')::numeric;
    if numeric_value is null or numeric_value<>trunc(numeric_value) or numeric_value<(q->>'ratingMin')::numeric or numeric_value>(q->>'ratingMax')::numeric then raise exception 'LIVE_BAD_ANSWER'; end if;
  elsif kind='ranking' then
    if jsonb_typeof(p_payload->'order')<>'array' then raise exception 'LIVE_BAD_ANSWER'; end if;
    select array_agg(value::integer) into ordered from jsonb_array_elements_text(p_payload->'order') value;
    if coalesce(array_length(ordered,1),0)<>jsonb_array_length(q->'options') or exists(select 1 from unnest(ordered) x where x<0 or x>=jsonb_array_length(q->'options')) or (select count(distinct x) from unnest(ordered) x)<>array_length(ordered,1) then raise exception 'LIVE_BAD_ANSWER'; end if;
    if q ? 'correctOrder' and p_payload->'order'=q->'correctOrder' then awarded_points:=points;end if;
  elsif kind='numeric' then
    numeric_value:=(p_payload->>'value')::numeric;
    if numeric_value is null then raise exception 'LIVE_BAD_ANSWER';end if;
    if abs(numeric_value-(q->>'correctNumber')::numeric)<=coalesce((q->>'tolerance')::numeric,0) then awarded_points:=points;end if;
  else raise exception 'LIVE_BAD_ANSWER';end if;
  elapsed:=greatest(0,coalesce((q->>'seconds')::integer,30)*1000-greatest(0,(extract(epoch from (s.deadline-clock_timestamp()))*1000)::integer));
  insert into public.live_answers(session_id,participant_id,question_index,option_index,payload,approved,elapsed_ms,points) values(p_session_id,p.id,s.question_index,option_index,p_payload,case when kind in ('word_cloud','open_text') then null else true end,elapsed,awarded_points);
  update public.live_participants set score=public.live_participants.score+awarded_points where id=p.id;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.live_control_session(uuid,text) from public,anon,authenticated;
revoke all on function public.live_submit_answer(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.live_control_session(uuid,text) to service_role;
grant execute on function public.live_submit_answer(uuid,text,jsonb) to service_role;
create table public.live_ai_usage(id uuid primary key default gen_random_uuid(),actor_id uuid not null references auth.users(id),created_at timestamptz not null default now(),model text not null);
create index live_ai_usage_actor_idx on public.live_ai_usage(actor_id,created_at desc);
alter table public.live_ai_usage enable row level security;
