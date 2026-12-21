begin;
-- Match the browser's occurrence IDs. Monthly plans retain their original ID.
create function private.unpaid_bills(s jsonb,period text)
returns table(cat text,amount bigint,due date,remind integer)
language sql stable set search_path='' as $$
  with plans as (
    select b,coalesce(b->>'cadence','monthly') as cadence,(period||'-01')::date as first,
      (b->>'first')::date as anchor
    from jsonb_array_elements(s->'fixed') b
    where b->>'start'<=period and (b->>'end' is null or b->>'end'>period)
  ), days as (
    select *, (first+interval '1 month - 1 day')::date as last,
      case cadence when 'daily' then 1 when 'weekly' then 7 when 'biweekly' then 14 end as step
    from plans
  ), occurrences as (
    select b,null::text as suffix,
      case when cadence='yearly' then least(last,first+extract(day from anchor)::int-1)
           when b->>'dueDay' is not null then least(last,first+(b->>'dueDay')::int-1) end as due
    from days where cadence='monthly' or
      (cadence='yearly' and anchor<=last and extract(month from first)=extract(month from anchor))
    union all
    select b,':'||to_char(first+i,'DD'),first+i
    from days cross join lateral generate_series(0,last-first) i
    where step is not null and first+i>=anchor and (first+i-anchor)%step=0
  )
  select b->>'cat',(b->>'amount')::bigint,due,coalesce((b->>'remind')::integer,0)
  from occurrences where not exists(
    select 1 from jsonb_array_elements(s->'rows') r
    where r->>'id'='fixed:'||(b->>'id')||coalesce(suffix,'')||'@'||period
  );
$$;
create function private.month_charges(s jsonb,period text)
returns table(cat text,amount bigint) language sql stable set search_path='' as $$
  select r->>'cat',(r->>'amount')::bigint from jsonb_array_elements(s->'rows') r
  where r @> '{"type":"expense","personal":false}' and left(r->>'date',7)=period
  union all
  select cat,amount from private.unpaid_bills(s,period);
$$;
revoke all on function private.month_charges(jsonb,text),private.unpaid_bills(jsonb,text) from public,anon,authenticated;
create or replace function private.month_cost(s jsonb, period text) returns bigint
language sql stable set search_path='' as $$
  select coalesce(sum(amount),0) from private.month_charges(s,period);
$$;

create or replace function private.category_alerts(s jsonb,period text,rev bigint) returns void
language plpgsql set search_path='' as $$
declare
  item record;
  threshold text;
  occurrence text;
begin
  if s->'categoryLimits' is null or s->'categoryLimits'='{}'::jsonb then return; end if;
  for item in
    with expenses as (
      select * from private.month_charges(s,period)
    ), totals as (
      select case when cat='Temizlik ve Temizlik ürünleri' then 'Temizlik ürünleri' else cat end as category,
        sum(amount) as spent from expenses group by 1
    )
    select category,spent,value::bigint as cap from totals
      join jsonb_each_text(s->'categoryLimits') on key=category
  loop
    threshold := case when item.spent>item.cap then 'over'
      when item.spent*5>=item.cap*4 then 'near' end;
    if threshold is not null then
      occurrence := period||':'||threshold||':'||item.category;
      perform private.notify_member(null,'budget',occurrence,rev,
        jsonb_build_object('category',true,'threshold',threshold,'remaining',item.cap-item.spent),occurrence);
    end if;
  end loop;
end $$;

create or replace function private.send_reminders(at_time timestamptz default now())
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
    for lead_days in 0..1 loop
      select count(*) into n from private.unpaid_bills(s,to_char(d+lead_days,'YYYY-MM'))
        where due=d+lead_days and remind=lead_days;
      if n>0 then
        perform private.notify_member(null,'bill',d::text||':'||lead_days,rev,
          jsonb_build_object('count',n,'lead',lead_days),d::text||':'||lead_days);
      end if;
    end loop;
  end if;
  if h=20 and d=last_day then
    perform private.notify_member(null,'summary',period,rev,jsonb_build_object('amount',private.month_cost(s,period)),period);
  end if;
end $$;
commit;
