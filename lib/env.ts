/**
 * Server-only environment access. Never import this from a client component —
 * the service-role key and admin password must never reach the browser bundle.
 */

function opt(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}

function num(name: string, fallback: number): number {
  const raw = opt(name);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const env = {
  /**
   * Explicit path to a Chrome/Chromium binary. Optional — chrome-launcher finds
   * a system install on its own. Set it on hosts where the binary lives
   * somewhere non-standard (e.g. /usr/bin/chromium-browser on some distros).
   */
  chromePath: opt("CHROME_PATH"),

  /**
   * How long a cached audit stays fresh. Long by default: a real Lighthouse run
   * costs ~30s of pinned CPU, and "Re-scan" exists for when you want it now.
   */
  auditCacheTtlHours: num("AUDIT_CACHE_TTL_HOURS", 24),

  supabaseUrl: opt("SUPABASE_URL") ?? opt("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseServiceRoleKey: opt("SUPABASE_SERVICE_ROLE_KEY"),

  upstashUrl: opt("UPSTASH_REDIS_REST_URL"),
  upstashToken: opt("UPSTASH_REDIS_REST_TOKEN"),

  resendApiKey: opt("RESEND_API_KEY"),
  ownerEmail: opt("OWNER_EMAIL") ?? "ayyanjpf@gmail.com",

  adminPassword: opt("ADMIN_PASSWORD"),

  siteUrl: opt("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000",
};

export const flags = {
  get hasSupabase() {
    return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
  },
  get hasUpstash() {
    return Boolean(env.upstashUrl && env.upstashToken);
  },
  get hasResend() {
    return Boolean(env.resendApiKey);
  },
};
