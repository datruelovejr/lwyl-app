-- Phase 1 Step 4: My Insights storage.
--
-- Three tables:
--   insight_reports   one full report per person per version (draft, approved, replaced)
--   insight_previews  one per dimension, tied to the report version it came from
--   insight_ratings   one "How true is this?" answer per person per preview
--
-- Rules today: only the Company Owner badge can read or write. Rules for the
-- person, their leaders, and administrators get added when Stage 2 builds those
-- badges (approved insights only).
--
-- A newer approved report replaces the old one, and its previews go with it.
-- Nobody edits a single preview by hand: previews and report sections can only
-- change while their report is a draft.
--
-- This file holds structure only. No insight text, names, or scores.

-- ─────────────── insight_reports ───────────────
create table public.insight_reports (
  id           uuid primary key default gen_random_uuid(),
  person_id    uuid not null references public.people(id) on delete cascade,
  version      integer not null check (version > 0),
  status       text not null default 'draft' check (status in ('draft', 'approved', 'replaced')),
  -- Full report sections keyed by the 17 dimension keys. Each value is the section text.
  sections     jsonb not null default '{}'::jsonb check (jsonb_typeof(sections) = 'object'),
  created_at   timestamptz not null default now(),
  created_by   uuid default auth.uid(),
  approved_at  timestamptz,
  approved_by  uuid,
  unique (person_id, version)
);

-- At most one approved report per person.
create unique index insight_reports_one_approved
  on public.insight_reports (person_id) where status = 'approved';

-- ─────────────── insight_previews ───────────────
create table public.insight_previews (
  id                uuid primary key default gen_random_uuid(),
  report_id         uuid not null references public.insight_reports(id) on delete cascade,
  dimension_key     text not null check (dimension_key in (
    'problems', 'people', 'pace', 'protocols',
    'aesthetic', 'economic', 'individualistic', 'political', 'altruistic', 'regulatory', 'theoretical',
    'empathy', 'practical_thinking', 'systems_judgment',
    'self_belief', 'role_awareness', 'self_direction'
  )),
  title             text not null,
  measures          text not null,
  personal_insight  text not null,
  created_at        timestamptz not null default now(),
  unique (report_id, dimension_key)
);

-- ─────────────── insight_ratings ───────────────
create table public.insight_ratings (
  id          uuid primary key default gen_random_uuid(),
  preview_id  uuid not null references public.insight_previews(id) on delete cascade,
  person_id   uuid not null references public.people(id) on delete cascade,
  answer      text not null check (answer in ('very_true', 'mostly_true', 'somewhat_true', 'not_true')),
  rated_by    uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (preview_id, person_id)
);

create index insight_previews_report_idx on public.insight_previews (report_id);
create index insight_ratings_preview_idx on public.insight_ratings (preview_id);

-- ─────────────── Replace and lock ───────────────

-- When a report becomes approved, the person's earlier approved report becomes
-- replaced. Its previews stay tied to it, so they're replaced together.
-- An approved or replaced report's sections can't change. Status can only move
-- draft -> approved -> replaced.
create or replace function public.insight_reports_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status <> 'draft' and new.sections is distinct from old.sections then
      raise exception 'An approved or replaced report cannot be edited. Load a new version instead.';
    end if;
    if new.person_id <> old.person_id or new.version <> old.version then
      raise exception 'A report''s person and version cannot change.';
    end if;
    if old.status = 'replaced' and new.status <> 'replaced' then
      raise exception 'A replaced report cannot come back. Load a new version instead.';
    end if;
    if old.status = 'approved' and new.status = 'draft' then
      raise exception 'An approved report cannot go back to draft.';
    end if;
  end if;

  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    update public.insight_reports
       set status = 'replaced'
     where person_id = new.person_id
       and status = 'approved'
       and id <> new.id;
    new.approved_at := coalesce(new.approved_at, now());
    new.approved_by := coalesce(new.approved_by, auth.uid());
  end if;

  return new;
end;
$$;

create trigger insight_reports_guard
  before insert or update on public.insight_reports
  for each row execute function public.insight_reports_guard();

-- Previews can be added, changed, or removed only while their report is a draft.
create or replace function public.insight_previews_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  rid uuid;
  st  text;
begin
  rid := case when tg_op = 'DELETE' then old.report_id else new.report_id end;
  select status into st from public.insight_reports where id = rid;
  -- A deleted report removes its previews through the cascade. Let that through.
  if st is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if st <> 'draft' then
    raise exception 'Previews of an approved or replaced report cannot change. Load a new version instead.';
  end if;
  if tg_op = 'UPDATE' and new.report_id <> old.report_id then
    raise exception 'A preview cannot move to another report.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger insight_previews_guard
  before insert or update or delete on public.insight_previews
  for each row execute function public.insight_previews_guard();

-- Keep updated_at current on rating changes.
create or replace function public.insight_ratings_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger insight_ratings_touch
  before update on public.insight_ratings
  for each row execute function public.insight_ratings_touch();

-- ─────────────── Rules ───────────────
alter table public.insight_reports  enable row level security;
alter table public.insight_previews enable row level security;
alter table public.insight_ratings  enable row level security;

revoke all on public.insight_reports, public.insight_previews, public.insight_ratings from anon;

create policy insight_reports_company_owner on public.insight_reports
  for all to authenticated
  using (public.is_company_owner()) with check (public.is_company_owner());

create policy insight_previews_company_owner on public.insight_previews
  for all to authenticated
  using (public.is_company_owner()) with check (public.is_company_owner());

create policy insight_ratings_company_owner on public.insight_ratings
  for all to authenticated
  using (public.is_company_owner()) with check (public.is_company_owner());
