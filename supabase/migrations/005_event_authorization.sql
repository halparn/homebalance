begin;
-- Never place a reusable credential in the provider-managed HTTP queue.
alter table public.task_push_events add column delivery_token uuid not null default gen_random_uuid();
create or replace function private.dispatch_task_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  config jsonb;
begin
  config := public.task_push_config();
  if config is not null then
    perform net.http_post(
      url := config->>'url',
      headers := jsonb_build_object('Content-Type','application/json','x-push-token',new.delivery_token),
      body := jsonb_build_object('record',jsonb_build_object('id',new.id)),
      timeout_milliseconds := 15000
    );
  end if;
  return new;
exception when others then
  raise warning 'Task notification dispatch unavailable';
  return new;
end $$;
commit;
