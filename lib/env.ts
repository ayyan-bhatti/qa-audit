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

  /**
   * How many headless Chrome instances may run at once. Each pins ~400MB;
   * keep this in line with the host's available RAM. Was hardcoded to 1
   * (fully serialized) — fine for solo testing, but under real concurrent
   * traffic one slow/failing audit blocked every other visitor's request.
   * 2 is a conservative bump, not a guess at the host's actual headroom.
   */
  maxConcurrentChrome: num("MAX_CONCURRENT_CHROME", 2),

  supabaseUrl: opt("SUPABASE_URL") ?? opt("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseServiceRoleKey: opt("SUPABASE_SERVICE_ROLE_KEY"),

  upstashUrl: opt("UPSTASH_REDIS_REST_URL"),
  upstashToken: opt("UPSTASH_REDIS_REST_TOKEN"),

  /**
   * Brevo (formerly Sendinblue) transactional email — free tier, no domain
   * required. `brevoSenderEmail` must be a sender verified in the Brevo
   * dashboard (Settings > Senders); Brevo rejects sends from anything else.
   */
  brevoApiKey: opt("BREVO_API_KEY"),
  brevoSenderEmail: opt("BREVO_SENDER_EMAIL") ?? "itx.ayan.bhatti@gmail.com",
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
  get hasBrevo() {
    return Boolean(env.brevoApiKey);
  },
};
