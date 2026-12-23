begin;
create table public.homes (
 id uuid primary key default gen_random_uuid(), budget bigint not null default 0 check(budget between 0 and 99999999999), name text not null check(length(trim(name)) between 1 and 80)
);
create table public.home_members (
 home_id uuid references public.homes not null, user_id uuid not null references auth.users,
 name text not null check(length(trim(name)) between 1 and 30), owner boolean not null default false,
 original_slot smallint, active boolean not null default true, primary key(home_id,user_id)
);
create index home_members_user on public.home_members(user_id,home_id);
create table private.home_invites (
 home_id uuid references public.homes not null, email text not null, primary key(home_id,email)
);
revoke all on private.home_invites from public,anon,authenticated;
create table public.home_entries (
 id uuid primary key default gen_random_uuid(), home_id uuid not null,
 actor uuid not null, kind text not null check(kind in ('expense','transfer','task','bill')),
 title text not null check(length(trim(title)) between 1 and 120),
 amount bigint not null check(amount between 0 and 99999999999),
 shares jsonb not null default '{}', recipient uuid, done boolean not null default false,
 repeat_days integer not null default 0 check(repeat_days between 0 and 365), rotate boolean not null default false,
 bill_id uuid references public.home_entries(id), occurrence date, unique(bill_id,occurrence),
 source_id text, unique(home_id,source_id),
 date date not null default ((now() at time zone 'Europe/Istanbul')::date),
 foreign key(home_id,actor) references public.home_members,
 foreign key(home_id,recipient) references public.home_members
);
create index home_entries_home_date on public.home_entries(home_id,date);
alter table public.homes enable row level security;
alter table public.home_members enable row level security;
alter table public.home_entries enable row level security;
revoke all on public.homes,public.home_members,public.home_entries from public,anon,authenticated;
grant select on public.homes,public.home_members,public.home_entries to authenticated;
create function private.in_home(h uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.home_members where home_id=h and user_id=auth.uid() and active)
$$;
revoke all on function private.in_home(uuid) from public;
grant execute on function private.in_home(uuid) to authenticated;
create policy home_read on public.homes for select to authenticated using(private.in_home(id));
create policy member_read on public.home_members for select to authenticated using(private.in_home(home_id));
create policy entry_read on public.home_entries for select to authenticated using(private.in_home(home_id));

create function private.manage_home(action text,h uuid,value text,display_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); account_email text;
begin
 select lower(u.email) into account_email from auth.users u where u.id=actor;
 if account_email is null or not (exists(select from private.access_requests where email=account_email and status='approved')
   or exists(select from public.household_members where user_id=actor)) then raise insufficient_privilege; end if;
 if action='create' then
   insert into public.homes(name) values(trim(value)) returning id into h;
   insert into public.home_members(home_id,user_id,name,owner) values(h,actor,trim(display_name),true);
 elsif action='join' then
   delete from private.home_invites i where i.home_id=h and i.email=account_email;
   if not found then raise insufficient_privilege; end if;
   insert into public.home_members(home_id,user_id,name) values(h,actor,trim(display_name))
   on conflict(home_id,user_id) do update set active=true;
 else
   if not exists(select from public.home_members where home_id=h and user_id=actor and owner and active) then raise insufficient_privilege; end if;
   if action='invite' and length(trim(value)) between 3 and 254 and position('@' in value)>1 then
     insert into private.home_invites values(h,lower(trim(value))) on conflict do nothing;
   elsif action='stop_bill' then
     update public.home_entries set done=true where id=value::uuid and home_id=h and kind='bill' and not done;
     if not found then raise exception 'Monthly expense unavailable'; end if;
   elsif action='budget' then
     update public.homes set budget=value::bigint where id=h;
   elsif action='remove' then
     update public.home_members set active=false where home_id=h and user_id=value::uuid and not owner and original_slot is null;
     if not found then raise insufficient_privilege; end if;
     delete from public.task_push_events e using public.push_devices d where e.device_id=d.id and d.user_id=value::uuid and e.details->>'home'=h::text;
     delete from private.home_invites i using auth.users u where i.home_id=h and i.email=lower(u.email) and u.id=value::uuid;
   else raise exception 'Invalid action'; end if;
 end if;
 return h;
end $$;
create function public.manage_home(action text,h uuid,value text,display_name text) returns uuid language sql set search_path='' as $$
 select private.manage_home(action,h,value,display_name)
$$;
create function private.add_home_entry(h uuid,k text,label text,cost bigint,target uuid,participants uuid[], custom_shares jsonb default null, due_date date default null, interval_days integer default 0, rotate_task boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); allocation jsonb:='{}'; n integer;
begin
 if not private.in_home(h) then raise insufficient_privilege; end if;
 if k in ('expense','bill') then
   n:=cardinality(participants);
   if cost<1 or coalesce(n,0)=0 or n<>(select count(*) from public.home_members where home_id=h and active and user_id=any(participants)) then raise exception 'Invalid allocation'; end if;
   select jsonb_object_agg(member,cost/n + case when position<=cost%n then 1 else 0 end) into allocation
   from (select member,row_number() over(order by member) as position from unnest(participants) member) numbered;
   if custom_shares is not null then
     if jsonb_typeof(custom_shares)<>'object' or (select count(*) from jsonb_each(custom_shares))<>n or exists(
       select from jsonb_each(custom_shares) kv where not(kv.key=any(participants::text[]))
       or jsonb_typeof(kv.value)<>'number' or kv.value::text !~ '^[0-9]{1,11}$'
     ) then raise exception 'Invalid member shares'; end if;
     if (select sum(value::bigint) from jsonb_each_text(custom_shares))<>cost then raise exception 'Shares must sum to amount'; end if;
     allocation:=custom_shares;
   end if;
   target:=null;
 elsif k in ('task','transfer') then
   if not exists(select from public.home_members where home_id=h and user_id=target and active)
     or (k='transfer' and (cost<1 or target=actor)) or (k='task' and cost<>0) then raise exception 'Invalid recipient or amount'; end if;
 else raise exception 'Invalid entry type'; end if;
 if k<>'task' and (interval_days<>0 or rotate_task) then raise exception 'Invalid recurrence'; end if;
 insert into public.home_entries(home_id,actor,kind,title,amount,shares,recipient,date,repeat_days,rotate)
 values(h,actor,k,label,cost,allocation,target,coalesce(due_date,(now() at time zone 'Europe/Istanbul')::date),case when k='bill' then extract(day from coalesce(due_date,(now() at time zone 'Europe/Istanbul')::date))::int else interval_days end,rotate_task);
end $$;
create function public.add_home_entry(h uuid,k text,label text,cost bigint,target uuid,participants uuid[], custom_shares jsonb default null, due_date date default null, interval_days integer default 0, rotate_task boolean default false) returns void language sql set search_path='' as $$
 select private.add_home_entry(h,k,label,cost,target,participants,custom_shares,due_date,interval_days,rotate_task)
$$;
create function private.finish_home_task(entry uuid) returns void language plpgsql security definer set search_path='' as $$
declare task public.home_entries; assignee uuid;
begin
 select * into task from public.home_entries where id=entry and kind='task' and recipient=auth.uid() and private.in_home(home_id) for update;
 if not found then raise insufficient_privilege; end if;
 if task.done then return; end if;
 update public.home_entries set done=true where id=entry;
 if task.repeat_days>0 then
   assignee:=task.recipient;
   if task.rotate then select user_id into assignee from public.home_members where home_id=task.home_id and active
     order by (user_id<=task.recipient),user_id limit 1; end if;
   insert into public.home_entries(home_id,actor,kind,title,amount,recipient,date,repeat_days,rotate)
   values(task.home_id,task.actor,'task',task.title,0,assignee,task.date+task.repeat_days,task.repeat_days,task.rotate);
 end if;
end $$;
create function public.finish_home_task(entry uuid) returns void language sql set search_path='' as $$ select private.finish_home_task(entry) $$;
revoke all on function private.manage_home(text,uuid,text,text), public.manage_home(text,uuid,text,text),private.add_home_entry(uuid,text,text,bigint,uuid,uuid[],jsonb,date,integer,boolean),public.add_home_entry(uuid,text,text,bigint,uuid,uuid[],jsonb,date,integer,boolean),private.finish_home_task(uuid),public.finish_home_task(uuid) from public,anon;
grant execute on function private.manage_home(text,uuid,text,text), public.manage_home(text,uuid,text,text),private.add_home_entry(uuid,text,text,bigint,uuid,uuid[],jsonb,date,integer,boolean),public.add_home_entry(uuid,text,text,bigint,uuid,uuid[],jsonb,date,integer,boolean),private.finish_home_task(uuid),public.finish_home_task(uuid) to authenticated;
-- Keep legacy writes visible in the original home's shared ledger.
create table private.original_home (singleton boolean primary key check(singleton), home_id uuid not null references public.homes);
revoke all on private.original_home from public,anon,authenticated;
create function private.copy_original_ledger(snapshot jsonb) returns void
language plpgsql set search_path='' as $$
declare h uuid; ids uuid[];
begin
 select home_id into h from private.original_home;
 if h is null then return; end if;
 select array_agg(user_id order by original_slot) into ids from public.home_members where home_id=h and original_slot is not null;
 if cardinality(ids) is distinct from 2 then raise exception 'Missing original member mapping'; end if;
 update public.home_members m set name=left(snapshot->'people'->m.original_slot->>'name',30)
 where m.home_id=h and m.original_slot is not null and length(trim(snapshot->'people'->m.original_slot->>'name'))>0;
 delete from public.home_entries e where e.home_id=h and e.source_id is not null and not exists(
   select from jsonb_array_elements(snapshot->'rows') r where r->>'id'=e.source_id and r->>'type' in ('expense','transfer') and r->'personal'='false');
 insert into public.home_entries(home_id,actor,kind,title,amount,shares,recipient,date,source_id)
 select h,ids[1+actor],kind,coalesce(nullif(r->>'cat',''),kind),amount,
   case when kind='expense' then jsonb_build_object(ids[1]::text,first_due,ids[2]::text,amount-first_due) else '{}'::jsonb end,
   case when kind='transfer' then ids[2-actor] end,(r->>'date')::date,r->>'id'
 from jsonb_array_elements(snapshot->'rows') r
 cross join lateral (select (r->>'who')::int actor,r->>'type' kind,(r->>'amount')::bigint amount) fields
 cross join lateral (select round(amount*(r->>'split')::numeric/100)::bigint first_due) dues
 where kind in ('expense','transfer') and r->'personal'='false' and r->>'date' is not null
 on conflict(home_id,source_id) do update set amount=excluded.amount,shares=excluded.shares,title=excluded.title,
 recipient=excluded.recipient,date=excluded.date,kind=excluded.kind,actor=excluded.actor;
end $$;
do $$
declare h uuid;
begin
 if (select count(*) from public.household_members)=2 then
   insert into public.homes(name) values('HomeBalance') returning id into h;
   insert into private.original_home values(true,h);
   insert into public.home_members(home_id,user_id,name,owner,original_slot)
   select h,user_id,case slot when 0 then 'A' else 'B' end,slot=0,slot from public.household_members;
   perform private.copy_original_ledger((select state from public.household where id=1));
 end if;
end $$;
create function private.refresh_original_ledger() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.copy_original_ledger(new.state);
 return new;
end $$;
create function private.revoke_original_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.home_members set active=false where home_id=(select home_id from private.original_home)
 and original_slot=old.slot and user_id=old.user_id;
 return null;
end $$;
create trigger revoke_original_member after delete or update of user_id,slot on public.household_members
for each row execute function private.revoke_original_member();
revoke all on function private.revoke_original_member() from public,anon,authenticated;
create trigger refresh_original_ledger after update of state on public.household for each row
 when(old.state->'rows' is distinct from new.state->'rows' or old.state->'people' is distinct from new.state->'people')
 execute function private.refresh_original_ledger();
revoke all on function private.refresh_original_ledger(),private.copy_original_ledger(jsonb) from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('home-entry-receipts','home-entry-receipts',false,2000000,array['application/pdf','image/png','image/jpeg','image/webp']);
create policy group_receipt_read on storage.objects for select to authenticated using(
 bucket_id='home-entry-receipts' and exists(select from public.home_entries e where name=e.home_id::text||'/'||e.id::text)
);
create policy group_receipt_write on storage.objects for insert to authenticated with check(
 bucket_id='home-entry-receipts' and exists(select from public.home_entries e where name=e.home_id::text||'/'||e.id::text
 and e.actor=auth.uid() and e.kind='expense' and e.source_id is null)
);
alter table public.push_devices drop constraint push_devices_user_id_fkey,
 add foreign key(user_id) references auth.users(id) on delete cascade;
alter table public.notification_preferences drop constraint notification_preferences_user_id_fkey,
 add foreign key(user_id) references auth.users(id) on delete cascade;
alter policy own_device on public.push_devices with check(user_id=auth.uid() and
 (exists(select from public.household_members) or exists(select from public.home_members m where m.user_id=auth.uid() and m.active)));
alter policy own_preferences on public.notification_preferences with check(user_id=auth.uid() and
 (exists(select from public.household_members) or exists(select from public.home_members m where m.user_id=auth.uid() and m.active)));
create function private.notify_home_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare category text;
begin
 if new.source_id is not null or new.kind='bill' then return new; end if;
 if tg_op='UPDATE' then
   if not(new.done and not old.done) then return new; end if;
   category:='completed';
 else category:=case new.kind when 'task' then 'assigned' else new.kind end; end if;
 insert into public.task_push_events(device_id,task_id,revision,kind,details)
 select d.id,new.id::text,case when category='completed' then 2 else 1 end,category,
 jsonb_build_object('home',new.home_id) || case when new.kind='task' then '{}'::jsonb else jsonb_build_object('amount',new.amount) end
 from public.home_members m join public.push_devices d on m.user_id=d.user_id
 left join public.notification_preferences p on p.user_id=m.user_id
 where m.home_id=new.home_id and m.active and m.user_id<>auth.uid()
 and case category when 'assigned' then m.user_id=new.recipient when 'completed' then m.user_id=new.actor
 when 'transfer' then m.user_id=new.recipient else new.shares ? m.user_id::text end
 and not category=any(coalesce(p.disabled,'{}')) and (new.kind='task' or new.amount>=coalesce(p.minimum,0))
 on conflict do nothing;
 return new;
end $$;
revoke all on function private.notify_home_entry() from public,anon,authenticated;
create trigger notify_home_entry after insert or update of done on public.home_entries
for each row execute function private.notify_home_entry();
create function private.pay_home_bill(entry uuid,expected_date date) returns void language plpgsql security definer set search_path='' as $$
declare bill public.home_entries; paid_on date:=(now() at time zone 'Europe/Istanbul')::date;
begin
 select * into bill from public.home_entries where id=entry and kind='bill' and private.in_home(home_id) for update;
 if not found then raise insufficient_privilege; end if;
 if bill.date is distinct from expected_date or bill.date>paid_on or bill.done then raise exception 'Bill changed or not yet due'; end if;
 insert into public.home_entries(home_id,actor,kind,title,amount,shares,date,bill_id,occurrence)
 values(bill.home_id,auth.uid(),'expense',bill.title,bill.amount,bill.shares,paid_on,bill.id,bill.date);
 update public.home_entries set date=(date_trunc('month',bill.date)+interval '1 month')::date+
 least(coalesce(bill.repeat_days,extract(day from bill.date)::int),extract(day from date_trunc('month',bill.date)+interval '2 months - 1 day')::int)-1
 where id=entry;
end $$;
create function public.pay_home_bill(entry uuid,expected_date date) returns void language sql set search_path='' as $$ select private.pay_home_bill(entry,expected_date) $$;
revoke all on function public.pay_home_bill(uuid,date),private.pay_home_bill(uuid,date) from public,anon;
grant execute on function public.pay_home_bill(uuid,date),private.pay_home_bill(uuid,date) to authenticated;
commit;
