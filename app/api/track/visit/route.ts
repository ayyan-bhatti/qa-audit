import { recordVisit } from "@/lib/store/visit-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Fire-and-forget page-view beacon. Never fails loudly — a broken visit
 * counter should never be visible to a site visitor.
 */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as { path?: unknown } | null;
    const path =
      typeof body?.path === "string" ? body.path.slice(0, 300) : "/";
    await recordVisit(path);
  } catch {
    /* swallow — tracking must never break the page */
  }
  return new Response(null, { status: 204 });
}
