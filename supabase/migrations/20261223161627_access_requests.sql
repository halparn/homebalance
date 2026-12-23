begin;
create schema if not exists private;
create table private.access_requests (
  email text primary key,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table private.access_requests enable row level security;
revoke all on private.access_requests from public, anon, authenticated;
grant usage on schema private to anon, authenticated, supabase_auth_admin;
grant select on private.access_requests to supabase_auth_admin;
create policy auth_reads_approvals on private.access_requests for select to supabase_auth_admin using (status='approved');

create function private.request_access(address text) returns void
language plpgsql security definer set search_path='' as $$
declare normalized text := lower(trim(address));
begin
  if normalized is null or length(normalized)>254 or normalized !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Invalid email address';
  end if;
  perform pg_advisory_xact_lock(71839011);
  if (select count(*) from private.access_requests where created_at > now()-interval '1 hour') >= 60 then
    raise exception 'Request limit reached';
  end if;
  insert into private.access_requests(email) values(normalized) on conflict do nothing;
end $$;
create function public.request_access(address text) returns void
language sql set search_path='' as $$ select private.request_access(address) $$;
revoke all on function private.request_access(text), public.request_access(text) from public;
grant execute on function private.request_access(text), public.request_access(text) to anon, authenticated;

create function public.check_signup_approval(event jsonb) returns jsonb
language sql stable set search_path='' as $$
  select case when event#>>'{user,app_metadata,provider}'='google' and exists (
    select from private.access_requests where email=lower(event#>>'{user,email}') and status='approved'
  ) then '{}'::jsonb else '{"error":{"http_code":403,"message":"Access approval required"}}'::jsonb end
$$;
revoke all on function public.check_signup_approval(jsonb) from public, anon, authenticated;
grant execute on function public.check_signup_approval(jsonb) to supabase_auth_admin;
commit;
