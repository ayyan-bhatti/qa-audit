-- SiteAuditor — Supabase schema
-- Run in the Supabase SQL editor. Both tables are touched ONLY by the server via
-- the service-role key, so RLS is enabled with no public policies: the anon key
-- can read/write nothing. Reports are served through our API by short id, and
-- there are no user accounts (audits are anonymous).

-- ---------------------------------------------------------------------------
-- audits — one row per completed audit. Doubles as the result cache, queried by
-- `url_key` + `last_checked_at`. The full AuditRecord is stored in `data`.
--
-- `url_key` is the normalized form of `url` (lowercased host, no leading www.,
-- no default port, no fragment, no trailing slash, sorted query) produced by
-- lib/audit/cache-key.ts. `url` keeps the exact URL that was audited, for
-- display; `url_key` is what the cache matches on so example.com,
-- www.Example.com/ and https://example.com all hit the same cached run.
-- ---------------------------------------------------------------------------
create table if not exists public.audits (
  id              text primary key,
  url             text not null,
  url_key         text,
  host            text,
  overall_score   integer,
  status          text not null default 'completed',
  data            jsonb not null,
  created_at      timestamptz not null default now(),
  completed_at    timestamptz,
  last_checked_at timestamptz
);

create index if not exists audits_urlkey_checked_idx
  on public.audits (url_key, last_checked_at desc);
create index if not exists audits_created_idx on public.audits (created_at desc);

alter table public.audits enable row level security;
-- (no policies: service role bypasses RLS; nobody else gets access)

-- ---------------------------------------------------------------------------
-- leads — manual-review requests AND free-audit email signups, split by
-- `kind`. Free-audit signups are created with an empty `name` (that form
-- only asks for email + site).
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  phone      text,
  site_url   text,
  message    text,
  audit_id   text references public.audits(id) on delete set null,
  status     text not null default 'new',   -- new | contacted | in progress | delivered
  notes      text,
  kind       text not null default 'manual_review', -- manual_review | free_audit
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_status_idx  on public.leads (status);
create index if not exists leads_kind_idx    on public.leads (kind);

alter table public.leads enable row level security;
-- (no policies: server-only access)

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
-- (no policies: server-only access)

-- ---------------------------------------------------------------------------
-- email_verifications — 6-digit codes proving a free-audit signup email is
-- real and reachable, before the scan runs. `leads` (kind = 'free_audit')
-- is what enforces one free audit per email for life; this table only
-- backs the code-entry step itself.
-- ---------------------------------------------------------------------------
create table if not exists public.email_verifications (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  code        text not null,
  attempts    int not null default 0,
  consumed_at timestamptz,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

create index if not exists email_verifications_email_idx
  on public.email_verifications (email, created_at desc);

alter table public.email_verifications enable row level security;
-- (no policies: server-only access)
