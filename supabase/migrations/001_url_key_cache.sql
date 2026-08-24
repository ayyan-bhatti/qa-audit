-- Migration: normalized-URL cache keys + honest "last checked" timestamp.
--
-- Run this in the Supabase SQL editor if your `audits` table already exists.
-- Fresh installs get all of this from schema.sql and can skip it.
--
-- Why: the cache used to match on the raw `url` string, so example.com,
-- www.example.com and example.com/ each triggered their own ~30s Lighthouse
-- run. It now matches on `url_key` (see lib/audit/cache-key.ts).

alter table public.audits add column if not exists url_key         text;
alter table public.audits add column if not exists last_checked_at timestamptz;

-- Backfill from the stored AuditRecord where possible. Note `last_checked_at`
-- backfills cleanly for every row (it falls back to completed_at/created_at),
-- but `url_key` only exists on records written AFTER this change — rows audited
-- before it keep a null url_key and will therefore miss the cache and be
-- re-audited once. That's deliberate: deriving the key from the raw url in SQL
-- would have to duplicate the normalization rules in a second place, and
-- letting those rows re-run once is cheaper than keeping the two in sync.
update public.audits
   set url_key = coalesce(url_key, data->>'urlKey')
 where url_key is null;

update public.audits
   set last_checked_at = coalesce(
         last_checked_at,
         (data->>'lastCheckedAt')::timestamptz,
         completed_at,
         created_at
       )
 where last_checked_at is null;

create index if not exists audits_urlkey_checked_idx
  on public.audits (url_key, last_checked_at desc);

-- The old index is superseded by the one above.
drop index if exists public.audits_url_created_idx;
