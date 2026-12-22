-- Both test members have a device. Slot 1 assigned task a to slot 0.
set role authenticated;
do $$
begin
 perform set_config('test.uid',md5('2'),true);
 insert into public.notification_preferences(minimum) values(20000);
 perform set_config('test.uid',md5('1'),true);
 assert not exists(select 1 from public.notification_preferences);
 begin
   insert into public.notification_preferences(user_id) values(md5('2')::uuid);
   raise exception 'Cross-account preference change';
 exception when insufficient_privilege then null;
 end;
 update public.household set version=version+1,state=jsonb_set(state,'{tasks,0,date}','"2024-02-29"');
 update public.household set version=version+1,state=jsonb_set(state,'{tasks,0,done}','true') ||
 '{"rows":[{"id":"a","who":0},{"id":"b","who":1},{"id":"a@2024-02-29","type":"work","who":0},
 {"id":"cash","type":"expense","who":0,"amount":20000,"personal":false},
 {"id":"small","type":"expense","who":0,"amount":19999,"personal":false},
 {"id":"private","type":"expense","who":0,"amount":50000,"personal":true},
 {"id":"fixed:rent@2024-02","type":"expense","date":"2024-02-01","who":0,"amount":40000,"personal":false},
 {"id":"sent","type":"transfer","who":0,"amount":30000,"personal":false}]}';
 update public.household set version=version+1,state=jsonb_set(state,'{rows,3,amount}','30000');
 update public.household set version=version+1,state=state #- '{rows,3}';
end $$;
reset role;
do $$ begin
 assert (select array_agg(kind order by kind)=array['completed','expense','paid','transfer'] from public.task_push_events where kind<>'assigned');
 assert not exists(select 1 from public.task_push_events e join public.push_devices d on e.device_id=d.id where kind<>'assigned' and d.user_id<>md5('2')::uuid);
end $$;
set role authenticated;
do $$ begin
 perform set_config('test.uid',md5('2'),true);
 update public.notification_preferences set disabled='{morning,transfer}',minimum=0;
 perform set_config('test.uid',md5('1'),true);
 update public.household set version=version+1,state=jsonb_set(state,'{rows,3,amount}','20001');
 update public.household set version=version+1,state=state #- '{rows,3}';
 update public.household set version=version+1,state=state ||
 '{"tasks":[{"id":"y","type":"work","date":"2024-02-28","who":0,"done":false},
 {"id":"z","type":"work","date":"2024-02-29","who":0,"done":false},
 {"id":"b","type":"work","date":"2024-02-29","who":1,"done":false}],
 "fixed":[{"id":"rent","start":"2024-02","amount":40000,"dueDay":31},
 {"id":"wifi","start":"2024-02","amount":10000,"dueDay":31,"end":"2024-03"}]}';
end $$;
reset role;
do $$
declare s jsonb := (select state from public.household);
begin
 assert (select count(*)=2 from public.task_push_events where kind in ('edited','deleted'));
 assert private.month_cost(s,'2024-02')=50000;
 perform private.send_reminders('2024-02-29 06:00Z');
 perform private.send_reminders('2024-02-29 06:00Z');
 perform private.send_reminders('2024-02-29 07:00Z');
 perform private.send_reminders('2024-02-29 15:00Z');
 perform private.send_reminders('2024-02-29 17:00Z');
 assert (select count(*)=1 from public.task_push_events where kind='morning');
 assert (select count(*)=1 from public.task_push_events where kind='late');
 assert (select count(*)=2 from public.task_push_events where kind='evening');
 assert (select count(*)=2 from public.task_push_events where kind='bill' and details->>'count'='1');
 assert (select count(*)=2 from public.task_push_events where kind='summary' and details->>'amount'='50000');
 perform private.budget_alert(s||'{"budget":62500}','2024-02',100);
 perform private.budget_alert(s||'{"budget":62500}','2024-02',101);
 perform private.budget_alert(s||'{"budget":49000}','2024-02',102);
 assert (select count(*)=4 from public.task_push_events where kind='budget');
end $$;

do $$
declare s jsonb := '{"categoryLimits":{"Market":10000,"Kira":20000},
  "fixed":[{"id":"rent","start":"2024-01","cat":"Kira","amount":20001}],
  "rows":[{"id":"x","type":"expense","date":"2024-03-01","personal":false,"amount":8000,"cat":"Market"},
  {"id":"y","type":"expense","date":"2024-03-01","personal":true,"amount":9000,"cat":"Market"}]}';
begin
 perform private.category_alerts(s,'2024-03',103);
 perform private.category_alerts(s,'2024-03',104);
 assert (select count(*)=2 from public.task_push_events where details @> '{"category":true,"threshold":"near","remaining":2000}');
 assert (select count(*)=2 from public.task_push_events where details @> '{"category":true,"threshold":"over","remaining":-1}');
end $$;

do $$
declare snapshot jsonb := '{"fixed":[
 {"id":"clean","cat":"Care","cadence":"biweekly","first":"2024-02-01","start":"2024-02","amount":10000,"remind":1},
 {"id":"tax","cat":"Tax","cadence":"yearly","first":"2024-02-29","start":"2024-02","amount":5000}],
 "rows":[{"id":"fixed:clean:15@2024-02","type":"expense","date":"2024-02-14","personal":false,"cat":"Care","amount":12345}]}';
begin
 assert private.month_cost(snapshot,'2024-02')=37345;
 assert (select count(*)=2 from private.unpaid_bills(snapshot,'2024-02') where remind=1);
 assert (select min(due)='2024-03-14'::date from private.unpaid_bills(snapshot,'2024-03'));
 assert (select due='2025-02-28'::date from private.unpaid_bills(snapshot,'2025-02') where cat='Tax');
end $$;
