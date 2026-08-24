import { updateLead } from "@/lib/store/lead-store";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/lead/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guarded by middleware (valid admin session required to reach /api/admin/*).
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }

  const patch: { status?: LeadStatus; notes?: string } = {};
  const status = (body as { status?: unknown }).status;
  const notes = (body as { notes?: unknown }).notes;

  if (typeof status === "string") {
    if (!LEAD_STATUSES.includes(status as LeadStatus)) {
      return Response.json({ ok: false, error: "invalid_status" }, { status: 400 });
    }
    patch.status = status as LeadStatus;
  }
  if (typeof notes === "string") {
    patch.notes = notes.slice(0, 4000);
  }

  const updated = await updateLead(params.id, patch);
  if (!updated) return Response.json({ ok: false }, { status: 404 });
  return Response.json({ ok: true, lead: updated });
}
