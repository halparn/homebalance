reset role;
alter table auth.users add column email text;
update auth.users set email=id::text||'@example.test';
insert into private.access_requests(email,status) select email,'approved' from auth.users;
set role authenticated;
do $$
declare a uuid:=md5('1')::uuid; b uuid:=md5('2')::uuid; c uuid:=md5('3')::uuid;
 h uuid; other_home uuid; item uuid;
begin
 perform set_config('test.uid',a::text,true);
 assert exists(select from public.homes where name='HomeBalance');
 update public.household set version=version+1,state=jsonb_set(state,'{rows}',(state->'rows')||
 '[{"id":"import-test","who":0,"type":"expense","date":"2026-01-15","cat":"Test","personal":false,"amount":101,"split":50}]');
 assert (select shares=jsonb_build_object(a::text,51,b::text,50) from public.home_entries where source_id='import-test');
 h:=public.manage_home('create',null,'Test home','Owner');
 perform public.manage_home('invite',h,b::text||'@example.test',null);
 perform set_config('test.uid',c::text,true);
 other_home:=public.manage_home('create',null,'Other home','Owner');
 assert not exists(select from public.homes where id=h);
 begin
 perform public.manage_home('join',h,null,'Unexpected');
 raise exception 'Uninvited member';
 exception when insufficient_privilege then null; end;
 perform set_config('test.uid',b::text,true);
 perform public.manage_home('join',h,null,'Second');
 perform set_config('test.uid',a::text,true);
 perform public.manage_home('invite',h,c::text||'@example.test',null);
 perform set_config('test.uid',c::text,true);
 perform public.manage_home('join',h,null,'Third');
 assert (select count(*)=2 from public.homes);
 perform public.add_home_entry(h,'expense','Groceries',101,null,array[a,b,c]);
 assert (select count(*)=3 and sum(value::int)=101 and min(value::int)=33 from public.home_entries e,jsonb_each_text(e.shares));
 select id into item from public.home_entries where home_id=h and kind='expense';
 insert into storage.objects values('home-entry-receipts',h::text||'/'||item::text);
 perform public.add_home_entry(h,'expense','Custom',101,null,array[b,c],jsonb_build_object(b::text,100,c::text,1));
 perform public.add_home_entry(h,'transfer','Settlement',33,a,null);
 perform public.add_home_entry(h,'task','Clean',0,b,null,null,'2026-12-20',7,true);
 select id into item from public.home_entries where kind='task';
 begin
 perform public.finish_home_task(item);
 raise exception 'Wrong assignee';
 exception when insufficient_privilege then null; end;
 perform set_config('test.uid',b::text,true);
 perform public.finish_home_task(item);
 perform public.finish_home_task(item);
 assert (select done from public.home_entries where id=item);
 assert (select count(*)=1 from public.home_entries where home_id=h and kind='task' and not done and recipient<>b and date='2026-12-27');
 perform set_config('test.uid',a::text,true);
 perform public.add_home_entry(h,'bill','Rent',12000,null,array[a,b,c],null,'2024-01-31');
 select id into item from public.home_entries where kind='bill';
 perform public.pay_home_bill(item,'2024-01-31');
 begin
   perform public.pay_home_bill(item,'2024-01-31');
   raise exception 'Duplicate bill payment accepted' using errcode='XX000';
 exception when raise_exception then null; end;
 perform public.pay_home_bill(item,'2024-02-29');
 assert (select date='2024-03-31' from public.home_entries where id=item);
 assert (select sum(amount)=24000 from public.home_entries where bill_id=item);
 perform public.manage_home('remove',h,c::text,null);
 perform set_config('test.uid',c::text,true);
 assert not exists(select from public.home_entries);
 assert not exists(select from storage.objects where bucket_id='home-entry-receipts');
 begin
 perform public.add_home_entry(h,'expense','Invalid',100,null,array[a]);
 raise exception 'Removed member write';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 assert exists(select from public.task_push_events where details ? 'home' and kind='assigned');
 assert not exists(select from public.task_push_events e join public.push_devices d on d.id=e.device_id where details ? 'home' and kind='assigned' and user_id=md5('1')::uuid and revision=1 and task_id in(select id::text from public.home_entries where recipient=md5('2')::uuid));
end $$;
