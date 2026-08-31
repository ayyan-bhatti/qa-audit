import { env } from "@/lib/env";
import { leadSchema, type LeadRecord } from "@/lib/lead/schema";
import { createLead } from "@/lib/store/lead-store";
import { sendLeadEmails } from "@/lib/email/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "validation", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // 1) Persist. 2) Email. A lead is "captured" if EITHER succeeds; only if both
  // fail do we tell the client to fall back to mailto so nothing is lost.
  const record = await createLead(input);

  const forEmail: LeadRecord =
    record ??
    {
      id: "unsaved",
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      siteUrl: input.website || null,
      message: input.message || null,
      auditId: input.auditId || null,
      status: "new",
      notes: null,
      kind: "manual_review",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

  const reportUrl = input.auditId
    ? `${env.siteUrl}/report/${input.auditId}`
    : undefined;

  const email = await sendLeadEmails(forEmail, reportUrl);

  const captured = record !== null || email.ownerNotified;
  if (!captured) {
    return Response.json({ ok: false, fallback: true }, { status: 502 });
  }

  return Response.json({ ok: true });
}
