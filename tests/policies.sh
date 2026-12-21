#!/bin/sh
set -eu
tmp=$(mktemp -d /tmp/household-db.XXXXXX)
initdb -D "$tmp/db" -A trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -c listen_addresses=''" -l "$tmp/db.log" -w start
trap 'pg_ctl -D "$tmp/db" -m fast -w stop' EXIT
sed '/^create extension if not exists pg_net;/d' supabase/migrations/004_push_delivery.sql > "$tmp/delivery.sql"
sed '/^create extension if not exists pg_cron;/d; /^select cron.schedule/d' supabase/migrations/006_notifications.sql > "$tmp/notifications.sql"
sed '/^select cron.schedule/d' supabase/migrations/007_category_limits.sql > "$tmp/limits.sql"
psql -v limits="$tmp/limits.sql" -v notifications="$tmp/notifications.sql" -v delivery="$tmp/delivery.sql" -X -q -v ON_ERROR_STOP=1 -h "$tmp" -d postgres <<'SQL'
create role service_role bypassrls;
create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
select current_setting('test.uid')::uuid
$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated;
grant select,insert,delete on storage.objects to authenticated;
\i supabase/migrations/001_household.sql
\i supabase/migrations/002_member_ownership.sql
\i supabase/migrations/003_task_push.sql
create schema vault;
create schema net;
create table vault.decrypted_secrets(decrypted_secret text,name text unique);
create function vault.create_secret(text,text) returns void language sql as $$
insert into vault.decrypted_secrets values ($1,$2)
$$;
create table net.requests(body jsonb,headers jsonb);
create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)
returns void language sql as $$ insert into net.requests values($3,$2) $$;
\i :delivery
\i supabase/migrations/005_event_authorization.sql
\i :notifications
\i :limits
\i supabase/migrations/008_recurring_expenses.sql
set role service_role;
do $$ begin
 assert public.task_push_config('{"url":"https://example.test"}')->>'url'='https://example.test';
end $$;
reset role;
insert into auth.users select md5(i::text)::uuid from generate_series(1,3) i;
insert into public.household_members select md5(i::text)::uuid,i-1 from generate_series(1,2) i;
set role authenticated;
do $$
begin
 perform set_config('test.uid',md5('1'),true);
 begin
 perform public.task_push_config();
 raise exception 'Unauthorized sender access';
 exception when insufficient_privilege then null;
 end;
 assert (select slot from public.household_members)=0;
 update public.household set state='{"v":1,"people":[{},{"name":"B","avatar":"🐼","color":"#ed8551"}],"tasks":[],"jobs":[],"rows":[{"id":"a","who":0}],"categories":[]}',version=1 where version=0;
 assert found;
 insert into storage.objects values('household-receipts',repeat('a',64));
 perform set_config('test.uid',md5('2'),true);
 assert (select slot from public.household_members)=1;
 assert (select version from public.household)=1;
 assert (select count(*) from storage.objects)=1;
 update public.household set version=2 where version=0;
 assert not found;
 -- The second member can add their own entry and plan for either member.
 update public.household set version=2, state=state ||
   '{"rows":[{"id":"a","who":0},{"id":"b","who":1}],"tasks":[{"who":0}]}';
 assert found;
 perform set_config('test.uid',md5('3'),true);
 assert (select count(*) from public.household_members)=0;
 assert (select count(*) from public.household)=0;
 assert (select count(*) from storage.objects)=0;
 update public.household set version=2;
 assert not found;
 begin
 insert into public.household_members values(auth.uid(),0);
 raise exception 'Unauthorized membership change';
 exception when insufficient_privilege then null;
 end;
 begin
 insert into storage.objects values('household-receipts',repeat('b',64));
 raise exception 'Unauthorized receipt write';
 exception when insufficient_privilege then null;
 end;
end $$;
do $$
declare
  change jsonb;
begin
 perform set_config('test.uid',md5('2'),true);
 for change in select value from jsonb_array_elements('[
   {"people":[{"name":"changed"},{}]},
   {"rows":[{"id":"a","who":0},{"id":"extra","who":0}]},
   {"rows":[{"id":"a","who":0,"amount":12}]},
   {"rows":[]},
   {"rows":[{"id":"a","who":1}]},
   {"rows":[{"id":"a","who":0},{"id":"a","who":1}]},
   {"rows":[{"id":"a","who":0},{"id":"bad","who":"1"}]}
 ]') loop
   begin
     update public.household set version=3, state=state || change;
     raise exception 'Unauthorized snapshot accepted';
   exception when insufficient_privilege then null;
   end;
 end loop;
 assert (select version=2 and jsonb_array_length(state->'rows')=2 from public.household);
 perform set_config('test.uid',md5('1'),true);
 update public.household set version=3, state=jsonb_set(state,'{rows,0,note}','"updated"');
 assert found;
end $$;
do $$
begin
 perform set_config('test.uid',md5('1'),true);
 insert into public.push_devices(endpoint,p256dh,auth,lang)
 values ('https://example.test/a',repeat('a',87),repeat('a',22),'tr');
 perform set_config('test.uid',md5('2'),true);
 assert (select count(*)=0 from public.push_devices);
 delete from public.push_devices;
 assert not found;
 insert into public.push_devices(endpoint,p256dh,auth,lang)
 values ('https://example.test/b',repeat('b',87),repeat('b',22),'en');
 update public.household set version=4, state=state ||
 '{"tasks":[{"id":"a","type":"work","who":0,"done":false},{"id":"b","type":"work","who":1,"done":false}]}';
 update public.household set version=5,state=jsonb_set(state,'{tasks,0,note}','"updated"');
 update public.household set version=5,state=state where version=4;
 assert not found;
 begin
 perform 1 from public.task_push_events;
 raise exception 'Event leak';
 exception when insufficient_privilege then null;
 end;
 perform set_config('test.uid',md5('3'),true);
 begin
 insert into public.push_devices(endpoint,p256dh,auth,lang)
 values ('https://example.test/c',repeat('c',87),repeat('c',22),'en');
 raise exception 'Unauthorized subscription';
 exception when insufficient_privilege then null;
 end;
end $$;
set role service_role;
do $$
begin
 assert (select count(*)=1 from public.task_push_events);
 assert (select task_id='a' and user_id=md5('1')::uuid from public.task_push_events e join public.push_devices d on d.id=e.device_id);
end $$;
reset role;
do $$ begin
 assert (select count(*)=1 from net.requests);
 assert (select headers->>'x-push-token'=delivery_token::text and not headers ? 'x-push-secret'
 from net.requests join public.task_push_events on body#>>'{record,id}'=id::text);
end $$;
\i tests/notifications.sql
SQL
echo 'PostgreSQL policy tests passed'
