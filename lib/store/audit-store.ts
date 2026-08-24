import { getSupabaseAdmin } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { AuditRecord } from "@/lib/audit/types";

/**
 * Audit persistence + the normalized-URL result cache.
 *
 * With Supabase configured, the `audits` table is the store AND the cache: we
 * query by `url_key` (see lib/audit/cache-key.ts) + recency. Without it,
 * per-process in-memory Maps keep local dev working — note these don't survive
 * across serverless invocations, which is exactly why Supabase is required in
 * production for permanent /report links.
 *
 * The cache window is long by default (24h) because a real Lighthouse run costs
 * ~30s of pinned CPU. Re-scan bypasses it explicitly rather than shortening it
 * for everyone.
 */

const memAudits = new Map<string, AuditRecord>();
const memUrlCache = new Map<string, { id: string; expires: number }>();

function cacheTtlMs(): number {
  return env.auditCacheTtlHours * 60 * 60 * 1000;
}

export async function saveAudit(record: AuditRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from("audits").upsert({
      id: record.id,
      url: record.url,
      url_key: record.urlKey,
      host: record.host,
      overall_score: record.overallScore,
      status: record.status,
      data: record,
      created_at: record.createdAt,
      completed_at: record.completedAt,
      last_checked_at: record.lastCheckedAt,
    });
    if (error) {
      console.error("[audit-store] saveAudit failed:", error.message);
      memAudits.set(record.id, record); // last-resort so the current request still resolves
    }
    return;
  }
  memAudits.set(record.id, record);
}

export async function getAudit(id: string): Promise<AuditRecord | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("audits")
      .select("data")
      .eq("id", id)
      .maybeSingle();
    if (error) console.error("[audit-store] getAudit failed:", error.message);
    if (data?.data) return data.data as AuditRecord;
    return memAudits.get(id) ?? null;
  }
  return memAudits.get(id) ?? null;
}

/**
 * Most recent completed audit for this normalized URL within the cache window.
 * Returns the whole record (not just an id) so a hit costs one round trip.
 */
export async function getCachedAudit(
  urlKey: string
): Promise<AuditRecord | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const since = new Date(Date.now() - cacheTtlMs()).toISOString();
    const { data } = await supabase
      .from("audits")
      .select("data")
      .eq("url_key", urlKey)
      .eq("status", "completed")
      .gte("last_checked_at", since)
      .order("last_checked_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (data?.data as AuditRecord | undefined) ?? null;
  }

  const hit = memUrlCache.get(urlKey);
  if (hit && hit.expires > Date.now()) {
    return memAudits.get(hit.id) ?? null;
  }
  if (hit) memUrlCache.delete(urlKey);
  return null;
}

export async function cacheAuditUrl(urlKey: string, id: string): Promise<void> {
  // Supabase uses the audits table itself as the cache — nothing extra to write.
  if (!getSupabaseAdmin()) {
    memUrlCache.set(urlKey, { id, expires: Date.now() + cacheTtlMs() });
  }
}

export interface AuditStats {
  count: number;
  topDomains: { host: string; count: number }[];
}

/** Audit volume + most-audited domains since `sinceMs` ago (admin dashboard). */
export async function getAuditStats(sinceMs: number): Promise<AuditStats> {
  const since = new Date(Date.now() - sinceMs).toISOString();
  const supabase = getSupabaseAdmin();

  let rows: { host: string | null }[] = [];
  if (supabase) {
    const { data } = await supabase
      .from("audits")
      .select("host")
      .gte("created_at", since);
    rows = (data ?? []) as { host: string | null }[];
  } else {
    rows = [...memAudits.values()]
      .filter((r) => r.createdAt >= since)
      .map((r) => ({ host: r.host }));
  }

  const counts = new Map<string, number>();
  for (const r of rows) {
    if (!r.host) continue;
    counts.set(r.host, (counts.get(r.host) ?? 0) + 1);
  }
  const topDomains = [...counts.entries()]
    .map(([host, count]) => ({ host, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return { count: rows.length, topDomains };
}
