import type { NextRequest } from "next/server";

import {
  auditRequestSchema,
  validatePublicUrl,
  AuditInputError,
} from "@/lib/audit/validate-url";
import { checkAuditRateLimit } from "@/lib/ratelimit";
import { auditCacheKey } from "@/lib/audit/cache-key";
import {
  getCachedAudit,
  saveAudit,
  cacheAuditUrl,
} from "@/lib/store/audit-store";
import { runAudit } from "@/lib/audit/orchestrator";
import type { ProgressEvent } from "@/lib/audit/types";
import { createLead, hasUsedFreeAudit } from "@/lib/store/lead-store";
import { isRecentlyVerified } from "@/lib/store/verification-store";
import { clientIp } from "@/lib/request-ip";

// Node runtime (dns, cheerio, chrome-launcher, streaming). A real Lighthouse run
// takes ~30s and can exceed a minute on a heavy page, so this route needs a host
// that allows long-running requests — see the deployment note in README.md.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

function sse(event: ProgressEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

/** Free-audit email capture — best-effort, never blocks or fails the audit itself. */
async function captureFreeAuditSignup(
  email: string | undefined,
  url: string,
  auditId: string
): Promise<void> {
  if (!email) return;
  try {
    await createLead({
      name: "",
      email,
      phone: "",
      website: url,
      message: "",
      auditId,
      kind: "free_audit",
    });
  } catch (err) {
    console.error("[audit] free-audit signup capture failed:", err);
  }
}

function singleEventStream(event: ProgressEvent): Response {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(sse(event));
      controller.close();
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

export async function POST(req: NextRequest): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = auditRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Enter a website URL to audit." }, { status: 400 });
  }

  // Validate + SSRF guard before anything touches the network.
  let url: URL;
  try {
    url = await validatePublicUrl(parsed.data.url);
  } catch (err) {
    if (err instanceof AuditInputError) {
      return Response.json({ error: err.message, code: err.code }, { status: 400 });
    }
    return Response.json({ error: "That URL couldn't be validated." }, { status: 400 });
  }

  // Free-audit signups (email present) must have code-verified that email
  // recently, and can't reuse an email that already has a free audit on
  // file — checked before the cache/rate-limit paths so neither can be
  // used to slip past the gate. Re-scans from the report page (no email)
  // are unaffected.
  const email = parsed.data.email?.toLowerCase();
  if (email) {
    if (!(await isRecentlyVerified(email))) {
      return Response.json(
        { error: "Verify your email before running the audit.", code: "email_not_verified" },
        { status: 403 }
      );
    }
    if (await hasUsedFreeAudit(email)) {
      return Response.json(
        {
          error: "This email has already used its free audit. Request a $199 manual review for a deeper look.",
          code: "already_used",
        },
        { status: 409 }
      );
    }
  }

  const urlKey = auditCacheKey(url);

  // Cached result for this normalized URL — served instantly, and checked before
  // the rate limiter so a cache hit is free (doesn't burn quota). `force` is the
  // Re-scan button: skip the cache and pay for a fresh run.
  if (!parsed.data.force) {
    const cached = await getCachedAudit(urlKey);
    // A "mobile"-only cached hit doesn't satisfy a desktop/both request — it
    // has no desktop data, so fall through to a fresh run in that case.
    if (cached && (parsed.data.device === "mobile" || cached.desktop)) {
      void captureFreeAuditSignup(email, parsed.data.url, cached.id);
      return singleEventStream({
        type: "done",
        id: cached.id,
        record: cached,
        cached: true,
      });
    }
  }

  // Rate limit by IP — only real (uncached) runs count. Matters more now that a
  // run means ~30s of pinned CPU on our own box rather than a call to Google.
  const rate = await checkAuditRateLimit(clientIp(req));
  if (!rate.ok) {
    const mins = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 60000));
    return Response.json(
      {
        error: "rate_limited",
        message: `You've used all ${rate.limit} free audits for this hour. Try again in about ${mins} minute${mins === 1 ? "" : "s"}, or request a manual review.`,
        resetAt: rate.resetAt,
      },
      { status: 429 }
    );
  }

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (event: ProgressEvent) => {
        if (closed) return;
        try {
          controller.enqueue(sse(event));
        } catch {
          closed = true; // client disconnected
        }
      };
      try {
        const record = await runAudit(url, {
          onProgress: send,
          includeDesktop: parsed.data.device !== "mobile",
        });
        await saveAudit(record);
        await cacheAuditUrl(record.urlKey, record.id);
        await captureFreeAuditSignup(email, parsed.data.url, record.id);
        send({ type: "done", id: record.id, record });
      } catch (err) {
        const message =
          err instanceof AuditInputError
            ? err.message
            : "The audit failed unexpectedly. Please try again in a moment.";
        send({ type: "error", code: "audit_failed", message });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed by a client disconnect */
        }
      }
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
