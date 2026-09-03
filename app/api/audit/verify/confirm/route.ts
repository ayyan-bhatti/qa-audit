import { z } from "zod";

import { checkVerifyRateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request-ip";
import { confirmVerification } from "@/lib/store/verification-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

const MESSAGES: Record<string, string> = {
  not_found: "Request a new code and try again.",
  expired: "That code expired. Request a new one.",
  wrong_code: "That code isn't right. Check your inbox and try again.",
  too_many_attempts: "Too many wrong attempts. Request a new code.",
};

export async function POST(req: Request): Promise<Response> {
  const rate = await checkVerifyRateLimit(clientIp(req));
  if (!rate.ok) {
    return Response.json(
      { ok: false, error: "rate_limited", message: "Too many attempts. Try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "validation", message: "Enter the 6-digit code." },
      { status: 400 }
    );
  }

  const outcome = await confirmVerification(parsed.data.email, parsed.data.code);
  if (!outcome.ok) {
    return Response.json(
      { ok: false, error: outcome.reason, message: MESSAGES[outcome.reason] },
      { status: 400 }
    );
  }

  return Response.json({ ok: true });
}
