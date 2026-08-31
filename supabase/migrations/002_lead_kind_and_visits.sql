-- Migration: distinguish free-audit email signups from paid manual-review
-- leads, and add raw page-view counting for the admin dashboard.
--
-- Run this in the Supabase SQL editor. Fresh installs get all of this from
-- schema.sql and can skip it.
--
-- Why: the free audit tool now optionally captures an email + site before
-- running, so those signups land in the same `leads` table as $199 manual
-- review requests. `kind` tells the admin dashboard which is which.

alter table public.leads add column if not exists kind text not null default 'manual_review';

create index if not exists leads_kind_idx on public.leads (kind);

-- ---------------------------------------------------------------------------
-- page_views — one row per page load, for a simple "visits this week" count.
-- Deliberately minimal: no cookies, no visitor identity, no uniques — just a
-- raw hit count per path, insert-only.
-- ---------------------------------------------------------------------------
create table if not exists public.page_views (
  id         bigint generated always as identity primary key,
  path       text not null,
  created_at timestamptz not null default now()
);

create index if not exists page_views_created_idx on public.page_views (created_at desc);

alter table public.page_views enable row level security;
-- (no policies: server-only access, same as audits/leads)
