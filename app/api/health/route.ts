export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Liveness check for Railway's healthcheckPath — deliberately just "is the
 * HTTP server itself responding," nothing more. Must stay independent of
 * Chrome/Lighthouse/Supabase: if it depended on those, a site that's merely
 * busy running someone else's audit would look "unhealthy" and get killed
 * mid-request, which is worse than the problem this is meant to catch (a
 * genuinely wedged process that isn't crashing on its own).
 */
export async function GET(): Promise<Response> {
  return Response.json({ ok: true });
}
