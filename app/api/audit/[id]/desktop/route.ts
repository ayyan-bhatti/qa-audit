import { getAudit, saveAudit } from "@/lib/store/audit-store";
import { isValidAuditId } from "@/lib/audit/id";
import { runLighthouse } from "@/lib/audit/lighthouse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

/** Runs (and caches) the desktop Lighthouse strategy for an existing audit. */
export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
): Promise<Response> {
  if (!isValidAuditId(params.id)) {
    return Response.json({ ok: false, reason: "not_found" }, { status: 404 });
  }
  const record = await getAudit(params.id);
  if (!record) {
    return Response.json({ ok: false, reason: "not_found" }, { status: 404 });
  }
  if (record.desktop) {
    return Response.json({ ok: true, desktop: record.desktop });
  }

  try {
    const outcome = await runLighthouse(record.url, "desktop", 120_000);
    record.desktop = outcome.result;
    await saveAudit(record);
    return Response.json({ ok: true, desktop: outcome.result });
  } catch {
    return Response.json(
      { ok: false, reason: "unavailable" },
      { status: 200 }
    );
  }
}
