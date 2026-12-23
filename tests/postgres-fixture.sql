create role service_role bypassrls;
create role anon;
create role supabase_auth_admin;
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
\i supabase/migrations/20261223161627_access_requests.sql
