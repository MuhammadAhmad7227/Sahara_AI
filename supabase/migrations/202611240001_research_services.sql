-- Server-only research review. Run once in a fresh Supabase project.
-- Source text and evidence are retained; source claims do not imply approval.
create table public.research_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.research_services (
  service_id text primary key,
  source jsonb not null,
  candidate_links jsonb not null default '{}',
  import_sha256 text not null,
  publication_status text not null default 'unreviewed' check (publication_status in ('unreviewed','needs_review','published')),
  review_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  version integer not null default 1 check (version > 0),
  imported_at timestamptz not null default now(),
  check (source->>'service_id' = service_id),
  check (publication_status <> 'published' or (reviewed_by is not null and reviewed_at is not null and length(trim(coalesce(review_note,''))) >= 10))
);
create table public.research_review_events (
  id bigint generated always as identity primary key,
  service_id text not null references public.research_services(service_id),
  reviewer uuid not null references auth.users(id),
  old_status text not null,
  new_status text not null,
  review_note text not null,
  created_at timestamptz not null default now()
);
create index research_services_status_name on public.research_services (publication_status, (source->>'service_name'));
alter table public.research_reviewers enable row level security;
alter table public.research_services enable row level security;
alter table public.research_review_events enable row level security;
revoke all on public.research_reviewers, public.research_services, public.research_review_events from anon, authenticated;
grant select, insert, update, delete on public.research_reviewers, public.research_services, public.research_review_events to service_role;
grant usage, select on sequence public.research_review_events_id_seq to service_role;

-- Single transaction: optimistic concurrency, reviewer membership, and audit event.
create function public.review_research_service(p_id text, p_expected_version integer, p_status text, p_note text, p_reviewer uuid)
returns public.research_services language plpgsql security invoker set search_path = '' as $$
declare existing public.research_services; updated public.research_services;
begin
  if not exists (select 1 from public.research_reviewers where user_id = p_reviewer) then raise exception 'reviewer_required'; end if;
  if p_status not in ('needs_review','published') or length(trim(coalesce(p_note,''))) < 10 or length(p_note) > 2000 then raise exception 'invalid_review'; end if;
  select * into existing from public.research_services where service_id = p_id for update;
  if not found then raise exception 'service_not_found'; end if;
  if existing.version <> p_expected_version then raise exception 'version_conflict'; end if;
  update public.research_services set publication_status = p_status, review_note = trim(p_note), reviewed_by = p_reviewer, reviewed_at = now(), version = version + 1 where service_id = p_id returning * into updated;
  insert into public.research_review_events(service_id, reviewer, old_status, new_status, review_note) values (p_id, p_reviewer, existing.publication_status, p_status, trim(p_note));
  return updated;
end $$;
revoke all on function public.review_research_service(text, integer, text, text, uuid) from public, anon, authenticated;
grant execute on function public.review_research_service(text, integer, text, text, uuid) to service_role;
