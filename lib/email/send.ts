import { Resend } from "resend";

import { env, flags } from "@/lib/env";
import type { LeadRecord } from "@/lib/lead/schema";

// resend.dev works to the account owner without domain verification; swap for a
// verified sender once a domain is set up (needed for the requester email).
const FROM = "SiteAuditor <onboarding@resend.dev>";

function esc(s: string): string {
  return s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]!));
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
  if (!flags.hasResend) {
    console.warn("[email] RESEND_API_KEY not configured — lead emails not sent");
    return { ownerNotified: false, requesterNotified: false, skipped: true };
  }

  const resend = new Resend(env.resendApiKey);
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

  let ownerNotified = false;
  let requesterNotified = false;

  try {
    const res = await resend.emails.send({
      from: FROM,
      to: env.ownerEmail,
      subject: `New manual review request — ${domain}`,
      html: ownerHtml,
      replyTo: lead.email,
    });
    if (res.error) console.error("[email] owner notify rejected by Resend:", res.error);
    ownerNotified = !res.error;
  } catch (err) {
    console.error("[email] owner notify failed:", err);
  }

  try {
    const res = await resend.emails.send({
      from: FROM,
      to: lead.email,
      subject: "We got your manual review request",
      html: requesterHtml,
    });
    if (res.error) console.error("[email] requester confirm rejected by Resend:", res.error);
    requesterNotified = !res.error;
  } catch (err) {
    console.error("[email] requester confirm failed:", err);
  }

  return { ownerNotified, requesterNotified, skipped: false };
}

/** Sends the 6-digit free-audit verification code. Returns false if Resend isn't configured or the send fails. */
export async function sendVerificationCode(email: string, code: string): Promise<boolean> {
  if (!flags.hasResend) {
    console.warn("[email] RESEND_API_KEY not configured — verification code not sent");
    return false;
  }

  const resend = new Resend(env.resendApiKey);
  const html = `
    <h2>Your SiteAuditor verification code</h2>
    <p style="font-size: 32px; font-weight: 700; letter-spacing: 4px;">${esc(code)}</p>
    <p>Enter this code to confirm your email and run your free audit. It expires in 10 minutes.</p>
    <p>Didn't request this? You can ignore this email.</p>
  `;

  try {
    const res = await resend.emails.send({
      from: FROM,
      to: email,
      subject: `${code} is your SiteAuditor verification code`,
      html,
    });
    if (res.error) console.error("[email] verification code rejected by Resend:", res.error);
    return !res.error;
  } catch (err) {
    console.error("[email] verification code send failed:", err);
    return false;
  }
}
