import { randomUUID } from "crypto";

import { getSupabaseAdmin } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { LeadInput, LeadKind, LeadRecord, LeadStatus } from "@/lib/lead/schema";

// In-memory fallback (local dev without Supabase). Per-process only.
const memLeads = new Map<string, LeadRecord>();

function rowToRecord(row: any): LeadRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    siteUrl: row.site_url ?? null,
    message: row.message ?? null,
    auditId: row.audit_id ?? null,
    status: (row.status ?? "new") as LeadStatus,
    notes: row.notes ?? null,
    kind: (row.kind ?? "manual_review") as LeadKind,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Persist a lead. Returns the record, or null if persistence failed entirely.
 * `kind` defaults to "manual_review" (the $199 form); free-audit email
 * capture passes "free_audit" explicitly and skips leadSchema validation
 * (that form only collects email + site, no name).
 */
export async function createLead(
  input: LeadInput & { kind?: LeadKind }
): Promise<LeadRecord | null> {
  const now = new Date().toISOString();
  const base = {
    name: input.name,
    email: input.email,
    phone: input.phone || null,
    site_url: input.website || null,
    message: input.message || null,
    audit_id: input.auditId || null,
    status: "new" as LeadStatus,
    notes: null as string | null,
    kind: input.kind ?? ("manual_review" as LeadKind),
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("leads")
      .insert(base)
      .select()
      .single();
    if (error || !data) {
      console.error("[lead-store] createLead failed:", error?.message);
      return null;
    }
    return rowToRecord(data);
  }

  const record: LeadRecord = {
    id: randomUUID(),
    ...base,
    phone: base.phone,
    siteUrl: base.site_url,
    message: base.message,
    auditId: base.audit_id,
    createdAt: now,
    updatedAt: now,
  };
  memLeads.set(record.id, record);
  return record;
}

/** True if `email` already has a free-audit lead on file — one free audit per email, for life. */
export async function hasUsedFreeAudit(email: string): Promise<boolean> {
  // The owner's own email never hits the cap — needed to test the tool
  // against arbitrary sites without burning a one-time slot every time.
  if (env.ownerEmail && email.toLowerCase() === env.ownerEmail.toLowerCase()) {
    return false;
  }
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("leads")
      .select("id")
      .eq("kind", "free_audit")
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    if (error) {
      console.error("[lead-store] hasUsedFreeAudit failed:", error.message);
      return false;
    }
    return !!data;
  }
  return [...memLeads.values()].some(
    (l) => l.kind === "free_audit" && l.email === email
  );
}

export async function listLeads(): Promise<LeadRecord[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[lead-store] listLeads failed:", error.message);
      return [];
    }
    return (data ?? []).map(rowToRecord);
  }
  return [...memLeads.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function getLead(id: string): Promise<LeadRecord | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      console.error("[lead-store] getLead failed:", error.message);
      return null;
    }
    return data ? rowToRecord(data) : null;
  }
  return memLeads.get(id) ?? null;
}

export async function updateLead(
  id: string,
  patch: { status?: LeadStatus; notes?: string }
): Promise<LeadRecord | null> {
  const now = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("leads")
      .update({ ...patch, updated_at: now })
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      console.error("[lead-store] updateLead failed:", error?.message);
      return null;
    }
    return rowToRecord(data);
  }
  const existing = memLeads.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...patch, updatedAt: now };
  memLeads.set(id, updated);
  return updated;
}
