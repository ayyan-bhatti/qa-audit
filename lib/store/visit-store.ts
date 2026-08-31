import { getSupabaseAdmin } from "@/lib/supabase/server";

/**
 * Raw page-view counting for the admin dashboard ("how many people visited").
 * Deliberately minimal — no cookies, no visitor identity, just a hit count
 * per path. Same Supabase-or-in-memory pattern as audit-store/lead-store.
 */

const memViews: { path: string; createdAt: string }[] = [];
const MEM_CAP = 5000;

export async function recordVisit(path: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from("page_views").insert({ path });
    if (error) console.error("[visit-store] recordVisit failed:", error.message);
    return;
  }
  memViews.push({ path, createdAt: new Date().toISOString() });
  if (memViews.length > MEM_CAP) memViews.splice(0, memViews.length - MEM_CAP);
}

export async function getVisitCount(sinceMs: number): Promise<number> {
  const since = new Date(Date.now() - sinceMs).toISOString();
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { count, error } = await supabase
      .from("page_views")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    if (error) {
      console.error("[visit-store] getVisitCount failed:", error.message);
      return 0;
    }
    return count ?? 0;
  }
  return memViews.filter((v) => v.createdAt >= since).length;
}
