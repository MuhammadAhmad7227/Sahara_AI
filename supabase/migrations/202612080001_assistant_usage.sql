-- Shared daily request limits for the paid assistant. No prompts are stored here.
-- Apply only after reviewing limits and deployment configuration.
create table public.assistant_daily_usage (
  usage_day date not null,
  scope text not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (usage_day, scope)
);
alter table public.assistant_daily_usage enable row level security;
revoke all on public.assistant_daily_usage from public, anon, authenticated;
grant select, insert, update on public.assistant_daily_usage to service_role;

create function public.claim_assistant_request(p_user_id uuid, p_user_limit integer, p_global_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare d date := (now() at time zone 'UTC')::date; u text := 'user:' || p_user_id::text; minute_key text := to_char(now() at time zone 'UTC', 'HH24MI'); uc integer; gc integer; um integer; gm integer;
begin
  if p_user_id is null or p_user_limit < 1 or p_user_limit > 100 or p_global_limit < 1 or p_global_limit > 10000 then return false; end if;
  -- Serialize reservations across serverless instances, including the global cap.
  perform pg_catalog.pg_advisory_xact_lock(812831962);
  insert into public.assistant_daily_usage (usage_day, scope, requests) values (d, 'global', 0), (d, u, 0), (d, 'minute:' || minute_key || ':global', 0), (d, 'minute:' || minute_key || ':' || u, 0) on conflict do nothing;
  select requests into gc from public.assistant_daily_usage where usage_day = d and scope = 'global';
  select requests into uc from public.assistant_daily_usage where usage_day = d and scope = u;
  select requests into gm from public.assistant_daily_usage where usage_day = d and scope = 'minute:' || minute_key || ':global';
  select requests into um from public.assistant_daily_usage where usage_day = d and scope = 'minute:' || minute_key || ':' || u;
  if gc >= p_global_limit or uc >= p_user_limit or gm >= 10 or um >= 2 then return false; end if;
  update public.assistant_daily_usage set requests = requests + 1 where usage_day = d and scope in ('global', u, 'minute:' || minute_key || ':global', 'minute:' || minute_key || ':' || u);
  return true;
end $$;
revoke all on function public.claim_assistant_request(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_assistant_request(uuid, integer, integer) to service_role;
