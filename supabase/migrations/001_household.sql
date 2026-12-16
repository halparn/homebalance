begin;

create table public.household_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  slot smallint unique not null check (slot in (0,1))
);
create table public.household (
  id smallint primary key check (id=1),
  version bigint not null default 0,
  state jsonb,
  check (state is null or (
    jsonb_typeof(state) = 'object' and state @> '{"v":1}' and
    state ?& array['people','rows','jobs','tasks','categories'] and
    jsonb_array_length(state->'people')=2 and
    jsonb_array_length(state->'rows')<=50000 and
    jsonb_typeof(state->'tasks')='array'
  ))
);
insert into public.household(id) values (1);
alter table public.household_members enable row level security;
alter table public.household enable row level security;
revoke all on public.household_members, public.household from public, anon, authenticated;
grant select on public.household_members, public.household to authenticated;
grant update(state,version) on public.household to authenticated;
create policy own_slot on public.household_members for select to authenticated
using (user_id=(select auth.uid()));
create policy members_read on public.household for select to authenticated
using (exists(select 1 from public.household_members));
create policy members_write on public.household for update to authenticated
using (exists(select 1 from public.household_members))
with check (state is not null and exists(select 1 from public.household_members));

create function public.guard_household() returns trigger language plpgsql set search_path='' as $$
begin
  if new.version<>old.version+1 then raise exception 'Invalid revision'; end if;
  return new;
end $$;
create trigger household_revision before update on public.household
for each row execute function public.guard_household();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('household-receipts','household-receipts',false,2000000,
array['application/pdf','image/png','image/jpeg','image/webp']);
create policy receipts_read on storage.objects for select to authenticated
using (bucket_id='household-receipts' and exists(select 1 from public.household_members));
create policy receipts_insert on storage.objects for insert to authenticated
with check (bucket_id='household-receipts' and name ~ '^[0-9a-f]{64}$'
and exists(select 1 from public.household_members));
create policy receipts_remove on storage.objects for delete to authenticated
using (bucket_id='household-receipts' and exists(select 1 from public.household_members)
and not exists(select 1 from public.household h, jsonb_array_elements(h.state->'rows') r
where r->>'receiptRef'=storage.objects.name));
commit;
