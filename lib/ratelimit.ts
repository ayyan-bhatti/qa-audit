import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { env, flags } from "@/lib/env";

const LIMIT = 5;
const WINDOW = "1 h";
const WINDOW_MS = 60 * 60 * 1000;

export interface RateResult {
  ok: boolean;
  remaining: number;
  /** Epoch ms when the window resets. */
  resetAt: number;
  limit: number;
}

let upstash: Ratelimit | null = null;
function getUpstash(): Ratelimit | null {
  if (!flags.hasUpstash) return null;
  if (!upstash) {
    upstash = new Ratelimit({
      redis: new Redis({ url: env.upstashUrl!, token: env.upstashToken! }),
      limiter: Ratelimit.slidingWindow(LIMIT, WINDOW),
      prefix: "siteauditor:audit",
      analytics: false,
    });
  }
  return upstash;
}

// Per-process sliding-window fallback for local dev (no Upstash configured).
const memHits = new Map<string, number[]>();

/** 5 audits per IP per hour, sliding window. */
export async function checkAuditRateLimit(ip: string): Promise<RateResult> {
  const rl = getUpstash();
  if (rl) {
    const r = await rl.limit(ip);
    return { ok: r.success, remaining: r.remaining, resetAt: r.reset, limit: r.limit };
  }

  const now = Date.now();
  const hits = (memHits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= LIMIT) {
    memHits.set(ip, hits);
    return { ok: false, remaining: 0, resetAt: hits[0] + WINDOW_MS, limit: LIMIT };
  }
  hits.push(now);
  memHits.set(ip, hits);
  return { ok: true, remaining: LIMIT - hits.length, resetAt: now + WINDOW_MS, limit: LIMIT };
}

// --- Admin login: a much tighter limit, since this is the one thing on the
// site that's actively worth someone trying to brute-force. Genuine typos
// rarely exceed a couple of attempts; this still leaves headroom for that.
const LOGIN_LIMIT = 8;
const LOGIN_WINDOW = "15 m";
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

let loginUpstash: Ratelimit | null = null;
function getLoginUpstash(): Ratelimit | null {
  if (!flags.hasUpstash) return null;
  if (!loginUpstash) {
    loginUpstash = new Ratelimit({
      redis: new Redis({ url: env.upstashUrl!, token: env.upstashToken! }),
      limiter: Ratelimit.slidingWindow(LOGIN_LIMIT, LOGIN_WINDOW),
      prefix: "siteauditor:admin-login",
      analytics: false,
    });
  }
  return loginUpstash;
}

const memLoginHits = new Map<string, number[]>();

/** 8 admin-login attempts per IP per 15 minutes, sliding window. */
export async function checkLoginRateLimit(ip: string): Promise<RateResult> {
  const rl = getLoginUpstash();
  if (rl) {
    const r = await rl.limit(ip);
    return { ok: r.success, remaining: r.remaining, resetAt: r.reset, limit: r.limit };
  }

  const now = Date.now();
  const hits = (memLoginHits.get(ip) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (hits.length >= LOGIN_LIMIT) {
    memLoginHits.set(ip, hits);
    return { ok: false, remaining: 0, resetAt: hits[0] + LOGIN_WINDOW_MS, limit: LOGIN_LIMIT };
  }
  hits.push(now);
  memLoginHits.set(ip, hits);
  return {
    ok: true,
    remaining: LOGIN_LIMIT - hits.length,
    resetAt: now + LOGIN_WINDOW_MS,
    limit: LOGIN_LIMIT,
  };
}

// --- Free-audit email verification: bounds how many codes/confirm attempts
// one IP can trigger, on top of the per-email caps in verification-store.ts.
const VERIFY_LIMIT = 10;
const VERIFY_WINDOW = "1 h";
const VERIFY_WINDOW_MS = 60 * 60 * 1000;

let verifyUpstash: Ratelimit | null = null;
function getVerifyUpstash(): Ratelimit | null {
  if (!flags.hasUpstash) return null;
  if (!verifyUpstash) {
    verifyUpstash = new Ratelimit({
      redis: new Redis({ url: env.upstashUrl!, token: env.upstashToken! }),
      limiter: Ratelimit.slidingWindow(VERIFY_LIMIT, VERIFY_WINDOW),
      prefix: "siteauditor:verify",
      analytics: false,
    });
  }
  return verifyUpstash;
}

const memVerifyHits = new Map<string, number[]>();

/** 10 verification requests/confirms per IP per hour, sliding window. */
export async function checkVerifyRateLimit(ip: string): Promise<RateResult> {
  const rl = getVerifyUpstash();
  if (rl) {
    const r = await rl.limit(ip);
    return { ok: r.success, remaining: r.remaining, resetAt: r.reset, limit: r.limit };
  }

  const now = Date.now();
  const hits = (memVerifyHits.get(ip) ?? []).filter((t) => now - t < VERIFY_WINDOW_MS);
  if (hits.length >= VERIFY_LIMIT) {
    memVerifyHits.set(ip, hits);
    return { ok: false, remaining: 0, resetAt: hits[0] + VERIFY_WINDOW_MS, limit: VERIFY_LIMIT };
  }
  hits.push(now);
  memVerifyHits.set(ip, hits);
  return {
    ok: true,
    remaining: VERIFY_LIMIT - hits.length,
    resetAt: now + VERIFY_WINDOW_MS,
    limit: VERIFY_LIMIT,
  };
}
