begin;

create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references public.household_members on delete cascade,
  disabled text[] not null default '{edited,deleted}',
  minimum bigint not null default 0 check (minimum between 0 and 99999999999)
);
alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from public,anon,authenticated;
grant select,insert,update on public.notification_preferences to authenticated;
create policy own_preferences on public.notification_preferences to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()) and exists(select 1 from public.household_members));

alter table public.task_push_events add column kind text not null default 'assigned',
  add column details jsonb not null default '{}';
create table private.assignment_origin (
  task_id text primary key, creator uuid not null references public.household_members on delete cascade
);
create table private.notification_history (
  device_id uuid references public.push_devices on delete cascade,
  occurrence text, primary key(device_id,occurrence)
);
revoke all on private.notification_history,private.assignment_origin from public,anon,authenticated;

-- Durable occurrence keys survive the sender consuming the event.
create function private.notify_member(recipient integer, category text, item text, rev bigint,
  details jsonb default '{}', occurrence text default null)
returns void language plpgsql set search_path='' as $$
declare device uuid;
begin
  for device in
    select d.id from public.push_devices d
    join public.household_members m on m.user_id=d.user_id
    left join public.notification_preferences p on p.user_id=d.user_id
    where (recipient is null or m.slot=recipient)
      and not (category=any(coalesce(p.disabled,'{edited,deleted}'::text[])))
      and (category not in ('expense','paid','transfer','edited','deleted')
        or (details->>'amount')::bigint >= coalesce(p.minimum,0))
  loop
    if occurrence is not null then
      insert into private.notification_history values(device,category||':'||occurrence)
      on conflict do nothing;
      if not found then continue; end if;
    end if;
    insert into public.task_push_events(device_id,task_id,revision,kind,details)
    values(device,case when category='assigned' then item else category||':'||item end,rev,category,details)
    on conflict do nothing;
  end loop;
end $$;

create function private.month_cost(s jsonb, period text) returns bigint
language sql immutable set search_path='' as $$
  with charges as (
    select r->>'id' as id,(r->>'amount')::bigint as amount
    from jsonb_array_elements(s->'rows') r
    where r @> '{"type":"expense","personal":false}' and left(r->>'date',7)=period
  )
  select coalesce((select sum(amount) from charges),0)+coalesce((
    select sum((b->>'amount')::bigint) from jsonb_array_elements(s->'fixed') b
    where b->>'start'<=period and (b->>'end' is null or b->>'end'>period)
      and not exists(select 1 from charges where id='fixed:'||(b->>'id')||'@'||period)
  ),0);
$$;

create function private.budget_alert(s jsonb, period text, rev bigint) returns void
language plpgsql set search_path='' as $$
declare
  budget bigint := (s->>'budget')::bigint;
  spent bigint;
  threshold text;
begin
  if coalesce(budget,0)<=0 then return; end if;
  spent := private.month_cost(s,period);
  threshold := case when spent>budget then 'over' when spent*5>=budget*4 then 'near' end;
  if threshold is not null then
    perform private.notify_member(null,'budget',period||threshold,rev,
      jsonb_build_object('threshold',threshold,'remaining',budget-spent),period||threshold);
  end if;
end $$;

create or replace function private.queue_task_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor integer;
  change record;
  kind text;
  entry jsonb;
  period text := to_char(now() at time zone 'Europe/Istanbul','YYYY-MM');
begin
  select slot into actor from public.household_members where user_id=auth.uid();
  if actor is null then return new; end if;
  if new.state->'tasks' is distinct from old.state->'tasks' then
    for change in
      select a as prev,b as curr from jsonb_array_elements(old.state->'tasks') a
      full join jsonb_array_elements(new.state->'tasks') b on a->>'id'=b->>'id'
      where a is distinct from b
    loop
      if change.prev @> '{"type":"work","done":false}' and change.prev->'who'=to_jsonb(actor)
        and (change.curr->'done'='true' or change.prev->'date'<>change.curr->'date')
        and exists(select 1 from private.assignment_origin o join public.household_members m on m.user_id=o.creator
          where o.task_id=change.prev->>'id' and m.slot<>actor)
        and exists(select 1 from jsonb_array_elements(new.state->'rows') r
          where r->>'id'=(change.prev->>'id')||'@'||(change.prev->>'date') and r->'who'=to_jsonb(actor) and r->>'type'='work')
      then
        perform private.notify_member(1-actor,'completed',change.prev->>'id',new.version);
      end if;
      if change.curr is null or change.curr->'done'='true' then
        delete from private.assignment_origin where task_id=change.prev->>'id';
      elsif change.curr @> '{"type":"work","done":false}' and change.curr->>'id' is not null
        and change.prev->'who' is distinct from change.curr->'who' then
        insert into private.assignment_origin values(change.curr->>'id',auth.uid())
        on conflict(task_id) do update set creator=excluded.creator;
        if change.curr->'who'=to_jsonb(1-actor) then
          perform private.notify_member(1-actor,'assigned',change.curr->>'id',new.version);
        end if;
      end if;
    end loop;
  end if;
  if new.state->'rows' is distinct from old.state->'rows' then
    for change in
      select a as prev,b as curr from jsonb_array_elements(old.state->'rows') a
      full join jsonb_array_elements(new.state->'rows') b on a->>'id'=b->>'id'
      where a is distinct from b
    loop
      entry := coalesce(change.curr,change.prev);
      if entry->'who' is distinct from to_jsonb(actor) or entry->'personal' is distinct from 'false'::jsonb then continue; end if;
      kind := case
        when entry->>'type'='transfer' and change.prev is null then 'transfer'
        when entry->>'type'<>'expense' then null
        when change.curr is null then 'deleted'
        when change.prev @> '{"type":"expense","personal":false}' then 'edited'
        when entry->>'id' like 'fixed:%' then 'paid'
        else 'expense' end;
      if kind is not null then
        perform private.notify_member(1-actor,kind,entry->>'id',new.version,jsonb_build_object('amount',entry->'amount'));
      end if;
    end loop;
  end if;
  if new.state->'budget' is distinct from old.state->'budget'
    or new.state->'fixed' is distinct from old.state->'fixed'
    or (new.state->'rows' is distinct from old.state->'rows' and coalesce((new.state->>'budget')::bigint,0)>0
      and private.month_cost(new.state,period)<>private.month_cost(old.state,period)) then
    perform private.budget_alert(new.state,period,new.version);
  end if;
  return new;
end $$;

create function private.send_reminders(at_time timestamptz default now())
returns void language plpgsql set search_path='' as $$
declare
  local_time timestamp := at_time at time zone 'Europe/Istanbul';
  h integer := extract(hour from local_time);
  d date := local_time::date;
  period text := to_char(d,'YYYY-MM');
  last_day date := (date_trunc('month',local_time)+interval '1 month - 1 day')::date;
  s jsonb;
  rev bigint;
  n integer;
  kind text;
begin
  select state,version into s,rev from public.household where id=1;
  if s is null then return; end if;
  if h=0 then
    delete from public.task_push_events where created_at<now()-interval '1 day';
    delete from private.notification_history where substring(occurrence from '[0-9]{4}-[0-9]{2}')<to_char(d-62,'YYYY-MM');
    if extract(day from d)=1 then perform private.budget_alert(s,period,rev); end if;
  end if;
  if h in (9,10,18) then
    kind := case h when 9 then 'morning' when 10 then 'late' else 'evening' end;
    for member in 0..1 loop
      select count(*) into n from jsonb_array_elements(s->'tasks') t
        where t @> '{"type":"work","done":false}' and t->'who'=to_jsonb(member)
        and t->>'date'=to_char(case when h=10 then d-1 else d end,'YYYY-MM-DD');
      if n>0 then
        perform private.notify_member(member,kind,d::text,rev,jsonb_build_object('count',n),d::text);
      end if;
    end loop;
  end if;
  if h=9 then
    select count(*) into n from jsonb_array_elements(s->'fixed') b
      where b->>'start'<=period and (b->>'end' is null or b->>'end'>period)
      and b->>'dueDay' is not null and least((b->>'dueDay')::integer,extract(day from last_day))=extract(day from d)
      and not exists(select 1 from jsonb_array_elements(s->'rows') r where r->>'id'='fixed:'||(b->>'id')||'@'||period);
    if n>0 then
      perform private.notify_member(null,'bill',d::text,rev,jsonb_build_object('count',n),d::text);
    end if;
  end if;
  if h=20 and d=last_day then
    perform private.notify_member(null,'summary',period,rev,jsonb_build_object('amount',private.month_cost(s,period)),period);
  end if;
end $$;
revoke all on function private.send_reminders(timestamptz),private.month_cost(jsonb,text),
  private.budget_alert(jsonb,text,bigint),private.notify_member(integer,text,text,bigint,jsonb,text) from public,anon,authenticated;

create extension if not exists pg_cron;
select cron.schedule('household-reminders','0 * * * *','select private.send_reminders()');
commit;
