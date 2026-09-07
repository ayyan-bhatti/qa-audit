import { env, flags } from "@/lib/env";
import type { LeadRecord } from "@/lib/lead/schema";

// Brevo: free tier, no domain required — just a verified single sender
// (Settings > Senders in the Brevo dashboard). Called directly over HTTP
// rather than via an SDK; it's one endpoint and this keeps the dependency
// list unchanged.
const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const SENDER = { name: "SiteAuditor", email: env.brevoSenderEmail };

function esc(s: string): string {
  return s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]!));
}

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

/** Posts one email via Brevo. Returns true on success; logs and returns false on any failure. */
async function sendViaBrevo(args: SendArgs): Promise<boolean> {
  try {
    const res = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": env.brevoApiKey!,
      },
      body: JSON.stringify({
        sender: SENDER,
        to: [{ email: args.to }],
        subject: args.subject,
        htmlContent: args.html,
        ...(args.replyTo ? { replyTo: { email: args.replyTo } } : {}),
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[email] Brevo rejected send:", res.status, body);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] Brevo send failed:", err);
    return false;
  }
}

export interface EmailOutcome {
  ownerNotified: boolean;
  requesterNotified: boolean;
  skipped: boolean;
}

export async function sendLeadEmails(
  lead: LeadRecord,
  reportUrl?: string
): Promise<EmailOutcome> {
  if (!flags.hasBrevo) {
    console.warn("[email] BREVO_API_KEY not configured — lead emails not sent");
    return { ownerNotified: false, requesterNotified: false, skipped: true };
  }

  const domain = lead.siteUrl
    ? (() => {
        try {
          return new URL(lead.siteUrl!).hostname;
        } catch {
          return lead.siteUrl!;
        }
      })()
    : "a site";

  const ownerHtml = `
    <h2>New manual review request</h2>
    <ul>
      <li><strong>Name:</strong> ${esc(lead.name)}</li>
      <li><strong>Email:</strong> ${esc(lead.email)}</li>
      <li><strong>Phone:</strong> ${esc(lead.phone ?? "—")}</li>
      <li><strong>Site:</strong> ${esc(lead.siteUrl ?? "—")}</li>
      <li><strong>Wants reviewed:</strong> ${esc(lead.message ?? "—")}</li>
    </ul>
    ${reportUrl ? `<p><a href="${esc(reportUrl)}">View their automated audit report</a></p>` : ""}
  `;

  const requesterHtml = `
    <h2>Thanks, ${esc(lead.name)} — we've got your request</h2>
    <p>We'll hand-review ${esc(domain)} and email you a written report within 48 hours.
    If we need anything, we'll reply to this address.</p>
    <p>— SiteAuditor</p>
  `;

  const ownerNotified = await sendViaBrevo({
    to: env.ownerEmail,
    subject: `New manual review request — ${domain}`,
    html: ownerHtml,
    replyTo: lead.email,
  });

  const requesterNotified = await sendViaBrevo({
    to: lead.email,
    subject: "We got your manual review request",
    html: requesterHtml,
  });

  return { ownerNotified, requesterNotified, skipped: false };
}

/** Sends the 6-digit free-audit verification code. Returns false if Brevo isn't configured or the send fails. */
export async function sendVerificationCode(email: string, code: string): Promise<boolean> {
  if (!flags.hasBrevo) {
    console.warn("[email] BREVO_API_KEY not configured — verification code not sent");
    return false;
  }

  const html = `
    <h2>Your SiteAuditor verification code</h2>
    <p style="font-size: 32px; font-weight: 700; letter-spacing: 4px;">${esc(code)}</p>
    <p>Enter this code to confirm your email and run your free audit. It expires in 10 minutes.</p>
    <p>Didn't request this? You can ignore this email.</p>
  `;

  return sendViaBrevo({
    to: email,
    subject: `${code} is your SiteAuditor verification code`,
    html,
  });
}
