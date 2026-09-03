import { randomInt, randomUUID } from "crypto";

import { getSupabaseAdmin } from "@/lib/supabase/server";

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 1 minute between sends to the same email
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
/** How long a verified email stays usable to actually start a scan. */
export const VERIFIED_WINDOW_MS = 30 * 60 * 1000;

interface VerificationRow {
  id: string;
  email: string;
  code: string;
  attempts: number;
  consumedAt: string | null;
  expiresAt: string;
  createdAt: string;
}

// In-memory fallback (local dev without Supabase). Per-process only.
const memRows: VerificationRow[] = [];

function rowFromDb(row: any): VerificationRow {
  return {
    id: row.id,
    email: row.email,
    code: row.code,
    attempts: row.attempts,
    consumedAt: row.consumed_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export type RequestOutcome =
  | { ok: true; code: string }
  | { ok: false; reason: "cooldown"; retryInMs: number }
  | { ok: false; reason: "too_many_sends" };

/**
 * Issues a fresh code for `email`, unless a very recent one is still live
 * (cooldown) or the hourly send cap is hit. Returns the plaintext code for
 * the caller to email — this store never emails anything itself.
 */
export async function requestVerification(email: string): Promise<RequestOutcome> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("email_verifications")
      .select("created_at, consumed_at")
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      console.error("[verification-store] requestVerification lookup failed:", error.message);
    } else if (data) {
      const recent = data[0];
      if (recent && !recent.consumed_at) {
        const age = now - new Date(recent.created_at).getTime();
        if (age < RESEND_COOLDOWN_MS) {
          return { ok: false, reason: "cooldown", retryInMs: RESEND_COOLDOWN_MS - age };
        }
      }
      const sentLastHour = data.filter(
        (r) => now - new Date(r.created_at).getTime() < 60 * 60 * 1000
      ).length;
      if (sentLastHour >= MAX_SENDS_PER_HOUR) {
        return { ok: false, reason: "too_many_sends" };
      }
    }

    const code = generateCode();
    const { error: insertError } = await supabase.from("email_verifications").insert({
      email,
      code,
      expires_at: new Date(now + CODE_TTL_MS).toISOString(),
    });
    if (insertError) {
      console.error("[verification-store] requestVerification insert failed:", insertError.message);
    }
    return { ok: true, code };
  }

  const mine = memRows.filter((r) => r.email === email);
  const recent = mine[mine.length - 1];
  if (recent && !recent.consumedAt) {
    const age = now - new Date(recent.createdAt).getTime();
    if (age < RESEND_COOLDOWN_MS) {
      return { ok: false, reason: "cooldown", retryInMs: RESEND_COOLDOWN_MS - age };
    }
  }
  const sentLastHour = mine.filter(
    (r) => now - new Date(r.createdAt).getTime() < 60 * 60 * 1000
  ).length;
  if (sentLastHour >= MAX_SENDS_PER_HOUR) {
    return { ok: false, reason: "too_many_sends" };
  }

  const code = generateCode();
  memRows.push({
    id: randomUUID(),
    email,
    code,
    attempts: 0,
    consumedAt: null,
    expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
    createdAt: new Date(now).toISOString(),
  });
  return { ok: true, code };
}

export type ConfirmOutcome =
  | { ok: true }
  | { ok: false; reason: "not_found" | "expired" | "wrong_code" | "too_many_attempts" };

/** Checks `code` against the latest unconsumed row for `email` and marks it consumed on match. */
export async function confirmVerification(email: string, code: string): Promise<ConfirmOutcome> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("email_verifications")
      .select("*")
      .eq("email", email)
      .is("consumed_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return { ok: false, reason: "not_found" };

    const row = rowFromDb(data);
    if (new Date(row.expiresAt).getTime() < now) return { ok: false, reason: "expired" };
    if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "too_many_attempts" };

    if (row.code !== code) {
      await supabase
        .from("email_verifications")
        .update({ attempts: row.attempts + 1 })
        .eq("id", row.id);
      return { ok: false, reason: "wrong_code" };
    }

    await supabase
      .from("email_verifications")
      .update({ consumed_at: new Date(now).toISOString() })
      .eq("id", row.id);
    return { ok: true };
  }

  const candidates = memRows
    .filter((r) => r.email === email && !r.consumedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const row = candidates[0];
  if (!row) return { ok: false, reason: "not_found" };
  if (new Date(row.expiresAt).getTime() < now) return { ok: false, reason: "expired" };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "too_many_attempts" };
  if (row.code !== code) {
    row.attempts += 1;
    return { ok: false, reason: "wrong_code" };
  }
  row.consumedAt = new Date(now).toISOString();
  return { ok: true };
}

/** True if `email` was successfully code-verified within the last `VERIFIED_WINDOW_MS`. */
export async function isRecentlyVerified(email: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - VERIFIED_WINDOW_MS).toISOString();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("email_verifications")
      .select("id")
      .eq("email", email)
      .not("consumed_at", "is", null)
      .gte("consumed_at", cutoff)
      .limit(1)
      .maybeSingle();
    if (error) {
      console.error("[verification-store] isRecentlyVerified failed:", error.message);
      return false;
    }
    return !!data;
  }

  return memRows.some(
    (r) => r.email === email && r.consumedAt && r.consumedAt >= cutoff
  );
}
