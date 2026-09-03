-- Migration: email verification for the free audit tool.
--
-- Run this in the Supabase SQL editor. Fresh installs get all of this from
-- schema.sql and can skip it.
--
-- Why: free audits were gated only by an unverified email field, so nothing
-- stopped the same person re-submitting a used email, or typing a
-- syntactically-valid-but-fake address. This table backs a 6-digit
-- email-code flow — the free-audit form now has to prove the address is
-- real before a scan runs, and the existing `leads` table (kind =
-- 'free_audit') is used to enforce one free audit per email for life.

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
-- (no policies: server-only access, same as audits/leads)
