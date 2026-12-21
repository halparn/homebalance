begin;
create extension if not exists pg_net;

-- Only the Edge Function can initialize or read the encrypted sender configuration.
create function private.task_push_config(candidate jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  config jsonb;
begin
  select decrypted_secret::jsonb into config from vault.decrypted_secrets where name='task_push';
  if config is null and candidate is not null then
    perform pg_advisory_xact_lock(191321);
    select decrypted_secret::jsonb into config from vault.decrypted_secrets where name='task_push';
    if config is null then
      config := candidate || jsonb_build_object('secret', gen_random_uuid()::text || gen_random_uuid()::text);
      perform vault.create_secret(config::text,'task_push');
    end if;
  end if;
  return config;
end $$;
revoke all on function private.task_push_config(jsonb) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.task_push_config(jsonb) to service_role;
create function public.task_push_config(candidate jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.task_push_config(candidate);
$$;
revoke all on function public.task_push_config(jsonb) from public,anon,authenticated;
grant execute on function public.task_push_config(jsonb) to service_role;

create function private.dispatch_task_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  config jsonb;
begin
  config := public.task_push_config();
  if config is not null then
    perform net.http_post(
      url := config->>'url',
      headers := jsonb_build_object('Content-Type','application/json','x-push-secret',config->>'secret'),
      body := jsonb_build_object('record',jsonb_build_object('id',new.id)),
      timeout_milliseconds := 15000
    );
  end if;
  return new;
exception when others then
  -- A provider outage must not roll back a household save.
  raise warning 'Task notification dispatch unavailable';
  return new;
end $$;
revoke all on function private.dispatch_task_push() from public,anon,authenticated;
create trigger dispatch_task_push after insert on public.task_push_events
for each row execute function private.dispatch_task_push();
commit;
