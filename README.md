# SiteAuditor

Paste a URL, get a scored report card — **Performance, Accessibility, SEO, and
Security** — in about a minute. Built especially for checking AI-generated sites.
No accounts, no signup; audits are anonymous.

## Status

| Area | State |
| ---- | ----- |
| Design system (light, hero-derived neutrals + `#00ffc6` accent, tokens + motion) | ✅ |
| Audit engine — local Lighthouse + own security scorer + broken-link crawl | ✅ |
| `POST /api/audit` — SSRF guard, IP rate-limit, URL-keyed cache, SSE progress | ✅ |
| Report `/report/[id]` — permanent, count-up rings, grouped findings, OG image | ✅ |
| Pricing → lead capture (modal → Supabase + Resend, mailto fallback) | ✅ |
| `/admin` — password-gated leads dashboard (status, notes, filter, CSV) | ✅ |
| Docs, footer, empty/loading/error states | ✅ |
| Self-audit — axe (structural) passing | ✅ |

## Stack

- **Next.js 14** (App Router) · TypeScript · Tailwind (token-driven design system)
- **Lighthouse** run locally via **chrome-launcher** · own security-header scorer ·
  **cheerio** link crawl
- **Supabase** (audits + leads) · **Upstash Redis** (rate limit) · **Resend** (email)
- **framer-motion**, **@react-three/fiber** (hero) · `next/og` (share images)
- SSRF hardening via **ipaddr.js** + DNS checks · validation via **zod**

**No paid or third-party audit API.** Lighthouse is the real open-source package
driving a headless Chrome this app launches itself; the security module is plain
`fetch` reading response headers. Neither needs a key.

## Getting started

```bash
corepack pnpm install
corepack pnpm dev        # http://localhost:3000
```

You need **Chrome or Chromium installed** — that's the only hard requirement.
`chrome-launcher` auto-detects a system install; set `CHROME_PATH` if yours
lives somewhere unusual. No env vars are required otherwise: the app falls back
to an in-memory rate limiter and in-memory audit/lead stores. Configure
[`.env.example`](./.env.example) for real behavior.

## ⚠️ Deployment: this needs a real server, not a serverless function

Running Lighthouse means launching a browser and pinning a CPU for ~30 seconds.
That rules out Vercel and equivalent platforms:

| Constraint | Why it breaks |
| --- | --- |
| Bundle size | Full Chromium is ~350MB; Vercel's unzipped lambda limit is 250MB. |
| Time | Hobby caps a function at 60s. Cold start + Chrome + Lighthouse often exceeds it. |
| Memory | ~1GB on Hobby. Chrome + Lighthouse OOMs on heavy pages. |
| **Score validity** | The real problem: performance scores measured on a throttled, CPU-contended lambda are noisy and low. You'd get *real* numbers that are *wrong*. |

**Deploy to a VPS** and run `corepack pnpm build && corepack pnpm start` behind a
reverse proxy. Oracle Cloud's Always Free ARM tier (4 OCPU / 24GB) is genuinely
free and comfortably more than enough. On a fresh Ubuntu box:

```bash
sudo apt install -y chromium-browser    # or google-chrome-stable
export CHROME_PATH=/usr/bin/chromium-browser
```

Chrome is launched with `--no-sandbox --disable-dev-shm-usage` on Linux, since
most VPS images either run the app as root or ship a 64MB `/dev/shm` that Chrome
crashes on. Make sure your proxy's read timeout exceeds 90s so long audits
aren't cut off mid-stream.

## How it works

- `POST /api/audit` validates + SSRF-checks the URL, serves a cached result if
  one exists for the normalized URL, rate-limits by IP (5/hr), then streams
  progress over SSE.
- The run happens in two phases. The cheap network modules (security headers,
  link crawl) go first and stream their results within seconds; Lighthouse then
  gets the machine to itself. Running them concurrently used to starve the short
  timeouts and add noise to the performance score.
- One failing source degrades its own category and never the whole report — a
  module that can't run reports "unavailable" with a retry, never a fake number.
- Results persist by short id; `/report/{id}` is a permanent, shareable page with
  an OG score card. Desktop Lighthouse loads on demand from a toggle.
- Scoring: Performance 30 / Accessibility 30 / SEO 20 / Security 20, renormalized
  when a source is unavailable. Full rubric at `/docs`.

## Caching

Audits are cached against a **normalized URL key** (lowercased host, no leading
`www.`, no default port, no fragment, no trailing slash, sorted query — see
[`lib/audit/cache-key.ts`](./lib/audit/cache-key.ts)), so `example.com`,
`www.Example.com/` and `https://example.com` all hit the same stored run instead
of each paying for 30s of CPU. The window is `AUDIT_CACHE_TTL_HOURS` (default
24); the **Re-scan** button bypasses it to force a fresh run.

## Data model

Two tables (`audits`, `leads`) — see [`supabase/schema.sql`](./supabase/schema.sql).
RLS is on with no public policies: only the server (service role) touches them.

## Admin

`/admin` is gated by `ADMIN_PASSWORD` (httpOnly cookie, middleware-enforced,
`noindex`). Not a user system. Verify it's locked with `curl -i localhost:3000/admin`.

## Scripts

- `dev`, `build`, `start`, `lint`, `typecheck`
- `node scripts/a11y-audit.mjs http://localhost:3000` — headless axe self-audit
