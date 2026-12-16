#!/bin/sh
set -eu
tmp=$(mktemp -d /tmp/household-db.XXXXXX)
initdb -D "$tmp/db" -A trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -c listen_addresses=''" -l "$tmp/db.log" -w start
trap 'pg_ctl -D "$tmp/db" -m fast -w stop' EXIT
psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -d postgres <<'SQL'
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
insert into auth.users select md5(i::text)::uuid from generate_series(1,3) i;
insert into public.household_members select md5(i::text)::uuid,i-1 from generate_series(1,2) i;
set role authenticated;
do $$
begin
 perform set_config('test.uid',md5('1'),true);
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
SQL
echo 'PostgreSQL policy tests passed'
