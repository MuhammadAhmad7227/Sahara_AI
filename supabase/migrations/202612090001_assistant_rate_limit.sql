-- Short-window abuse protection. No prompts or SDP are stored. Independent of daily quotas.
create table public.assistant_rate_windows (
  window_start timestamptz not null,
  scope text not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (window_start, scope)
);
alter table public.assistant_rate_windows enable row level security;
revoke all on public.assistant_rate_windows from public, anon, authenticated;
grant select, insert, update, delete on public.assistant_rate_windows to service_role;

create function public.claim_assistant_rate_window(p_user_id uuid, p_user_limit integer, p_global_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare bucket timestamptz := pg_catalog.date_trunc('minute', pg_catalog.now());
  user_scope text := 'user:' || p_user_id::text; uc integer; gc integer;
begin
  if p_user_id is null or p_user_limit is null or p_global_limit is null
     or p_user_limit < 1 or p_user_limit > 120 or p_global_limit < 1 or p_global_limit > 10000 then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(812831963);
  delete from public.assistant_rate_windows where window_start < bucket - interval '1 hour';
  insert into public.assistant_rate_windows(window_start, scope) values (bucket, 'global'), (bucket, user_scope) on conflict do nothing;
  select requests into gc from public.assistant_rate_windows where window_start = bucket and scope = 'global';
  select requests into uc from public.assistant_rate_windows where window_start = bucket and scope = user_scope;
  if gc >= p_global_limit or uc >= p_user_limit then return false; end if;
  update public.assistant_rate_windows set requests = requests + 1 where window_start = bucket and scope in ('global', user_scope);
  return true;
end $$;
revoke all on function public.claim_assistant_rate_window(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_assistant_rate_window(uuid, integer, integer) to service_role;
