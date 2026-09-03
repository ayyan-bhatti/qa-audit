import { z } from "zod";

import { checkVerifyRateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request-ip";
import { isDisposableEmail } from "@/lib/lead/disposable-domains";
import { hasUsedFreeAudit } from "@/lib/store/lead-store";
import { requestVerification } from "@/lib/store/verification-store";
import { sendVerificationCode } from "@/lib/email/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
});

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
      { ok: false, error: "validation", message: "Enter a valid email address." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;

  if (isDisposableEmail(email)) {
    return Response.json(
      { ok: false, error: "disposable", message: "That looks like a temporary email address. Use a real one to get your free audit." },
      { status: 400 }
    );
  }

  if (await hasUsedFreeAudit(email)) {
    return Response.json(
      {
        ok: false,
        error: "already_used",
        message: "This email has already used its free audit. Request a $199 manual review for a deeper look.",
      },
      { status: 409 }
    );
  }

  const outcome = await requestVerification(email);
  if (!outcome.ok) {
    if (outcome.reason === "cooldown") {
      return Response.json(
        {
          ok: false,
          error: "cooldown",
          message: "A code was just sent — check your inbox, or wait a moment before requesting another.",
          retryInMs: outcome.retryInMs,
        },
        { status: 429 }
      );
    }
    return Response.json(
      { ok: false, error: "too_many_sends", message: "Too many codes requested for this email. Try again in an hour." },
      { status: 429 }
    );
  }

  const sent = await sendVerificationCode(email, outcome.code);
  if (!sent) {
    return Response.json(
      { ok: false, error: "send_failed", message: "Couldn't send the verification email. Please try again." },
      { status: 502 }
    );
  }

  return Response.json({ ok: true });
}
