begin;

-- Keep the revision trigger from 001. Compare the other member's portion
-- of each snapshot, including receipts, even on direct PostgREST writes.
create function public.guard_member_entries() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  actor integer;
  partner integer;
  defaults constant jsonb := '[{"name":"A","avatar":"🦊","color":"#7853df"},{"name":"B","avatar":"🐼","color":"#ed8551"}]';
begin
  select slot into actor from public.household_members where user_id = auth.uid();
  partner := 1 - actor;
  if actor is null or jsonb_typeof(new.state->'people') is distinct from 'array'
      or jsonb_typeof(new.state->'rows') is distinct from 'array'
      or (new.state->'people'->partner) is distinct from
         (coalesce(old.state->'people', defaults)->partner) then
    raise insufficient_privilege using message = 'Invalid member profile change';
  end if;

  if exists (
    select 1 from jsonb_array_elements(new.state->'rows') r
    where jsonb_typeof(r->'id') is distinct from 'string'
       or r->>'id' = '' or r->'who' is null or r->'who' not in ('0'::jsonb,'1'::jsonb)
  ) or exists (
    select 1 from jsonb_array_elements(new.state->'rows') r
    group by r->>'id' having count(*) > 1
  ) then
    raise insufficient_privilege using message = 'Invalid entry identity';
  end if;

  if (select jsonb_agg(r order by r->>'id') from jsonb_array_elements(old.state->'rows') r
      where r->'who' = to_jsonb(partner)) is distinct from
     (select jsonb_agg(r order by r->>'id') from jsonb_array_elements(new.state->'rows') r
      where r->'who' = to_jsonb(partner)) then
    raise insufficient_privilege using message = 'Cannot change another member''s entries';
  end if;
  return new;
end $$;

create trigger household_member_entries before update of state on public.household
for each row execute function public.guard_member_entries();
commit;
