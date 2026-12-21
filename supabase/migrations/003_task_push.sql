begin;

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.household_members(user_id) on delete cascade,
  endpoint text unique not null check (length(endpoint) between 10 and 2048),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  lang text not null check (lang in ('tr','en'))
);
create table public.task_push_events (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.push_devices(id) on delete cascade,
  task_id text not null,
  revision bigint not null,
  created_at timestamptz not null default now(),
  unique(device_id,revision,task_id)
);
alter table public.push_devices enable row level security;
alter table public.task_push_events enable row level security;
revoke all on public.push_devices, public.task_push_events from public, anon, authenticated;
grant select,delete on public.push_devices to authenticated, service_role;
grant insert(endpoint,p256dh,auth,lang) on public.push_devices to authenticated;
grant select,delete on public.task_push_events to service_role;
create policy own_device on public.push_devices for all to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()) and exists(select 1 from public.household_members));

create schema if not exists private;
create function private.queue_task_push() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or new.state->'tasks' is not distinct from old.state->'tasks' then
    return new;
  end if;
  insert into public.task_push_events(device_id,task_id,revision)
  select d.id,t->>'id',new.version
  from jsonb_array_elements(new.state->'tasks') t
  join public.household_members m on t->'who'=to_jsonb(m.slot)
  join public.push_devices d on d.user_id=m.user_id
  where m.user_id<>auth.uid() and exists(select 1 from public.household_members where user_id=auth.uid())
    and t @> '{"type":"work","done":false}'
    and length(t->>'id') between 1 and 120
    and not exists (
      select 1 from jsonb_array_elements(old.state->'tasks') prior
      where prior->>'id'=t->>'id' and prior->'who'=t->'who'
    )
  on conflict do nothing;
  return new;
end $$;
revoke all on function private.queue_task_push() from public,anon,authenticated;
create trigger task_assignments after update of state on public.household
for each row execute function private.queue_task_push();
commit;
