begin;

-- Category caps use the existing budget preference and one notification per
-- device, category, month and threshold. Pending bills count until settled.
create function private.category_alerts(s jsonb,period text,rev bigint) returns void
language plpgsql set search_path='' as $$
declare
  item record;
  threshold text;
  occurrence text;
begin
  if s->'categoryLimits' is null or s->'categoryLimits'='{}'::jsonb then return; end if;
  for item in
    with paid as (
      select r->>'id' as id,r->>'cat' as cat,(r->>'amount')::bigint as amount
      from jsonb_array_elements(s->'rows') r
      where r @> '{"type":"expense","personal":false}' and left(r->>'date',7)=period
    ), expenses as (
      select cat,amount from paid
      union all
      select b->>'cat',(b->>'amount')::bigint from jsonb_array_elements(s->'fixed') b
      where b->>'start'<=period and (b->>'end' is null or b->>'end'>period)
        and not exists(select 1 from paid where id='fixed:'||(b->>'id')||'@'||period)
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

create function private.check_category_alerts() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null and exists(select 1 from public.household_members where user_id=auth.uid()) then
    perform private.category_alerts(new.state,to_char(now() at time zone 'Europe/Istanbul','YYYY-MM'),new.version);
  end if;
  return new;
end $$;
create trigger category_alerts after update of state on public.household
for each row when (new.state ? 'categoryLimits' and
 (new.state->'rows' is distinct from old.state->'rows' or
  new.state->'fixed' is distinct from old.state->'fixed' or
  new.state->'categoryLimits' is distinct from old.state->'categoryLimits'))
execute function private.check_category_alerts();

create function private.hourly_notifications() returns void
language plpgsql set search_path='' as $$
declare local_time timestamp := now() at time zone 'Europe/Istanbul';
begin
  perform private.send_reminders();
  if extract(day from local_time)=1 and extract(hour from local_time)=0 then
    perform private.category_alerts(state,to_char(local_time,'YYYY-MM'),version)
    from public.household where id=1;
  end if;
end $$;

revoke all on function private.category_alerts(jsonb,text,bigint),
 private.check_category_alerts(),private.hourly_notifications() from public,anon,authenticated;
select cron.schedule('household-reminders','0 * * * *','select private.hourly_notifications()');
commit;
