import { safeFetch } from "@/lib/http/safe-fetch";
import { makeFinding } from "@/lib/audit/findings";
import type { Finding, SecurityCheckResult, SecurityResult, Severity } from "@/lib/audit/types";

interface CheckSpec {
  id: string;
  label: string;
  points: number;
  severity: Severity; // when missing
  howToFix: string;
  evaluate: (h: Headers, ctx: Ctx) => { passed: boolean; detail?: string };
}

interface Ctx {
  finalUrl: string;
  httpRedirectsToHttps: boolean | null; // null = couldn't probe port 80
}

function header(h: Headers, name: string): string | null {
  return h.get(name);
}

function maxAgeOf(value: string): number {
  const m = /max-age\s*=\s*(\d+)/i.exec(value);
  return m ? parseInt(m[1], 10) : 0;
}

const HSTS_MIN = 15768000; // 6 months

const CHECKS: CheckSpec[] = [
  {
    id: "hsts",
    label: "HTTP Strict Transport Security",
    points: 20,
    severity: "high",
    howToFix:
      "Add a Strict-Transport-Security header with max-age of at least 15768000 (6 months), ideally with includeSubDomains.",
    evaluate: (h) => {
      const v = header(h, "strict-transport-security");
      if (!v) return { passed: false };
      const age = maxAgeOf(v);
      return {
        passed: age >= HSTS_MIN,
        detail: v.slice(0, 120),
      };
    },
  },
  {
    id: "csp",
    label: "Content Security Policy",
    points: 25,
    severity: "high",
    howToFix:
      "Add an enforcing Content-Security-Policy header (not report-only) that restricts script and style sources to trusted origins.",
    evaluate: (h) => {
      const v = header(h, "content-security-policy");
      return { passed: !!v, detail: v ? v.slice(0, 120) : undefined };
    },
  },
  {
    id: "nosniff",
    label: "X-Content-Type-Options",
    points: 10,
    severity: "low",
    howToFix: "Add the header X-Content-Type-Options: nosniff.",
    evaluate: (h) => {
      const v = header(h, "x-content-type-options");
      return { passed: (v ?? "").toLowerCase().includes("nosniff") };
    },
  },
  {
    id: "frame",
    label: "Clickjacking protection",
    points: 15,
    severity: "medium",
    howToFix:
      "Set X-Frame-Options: DENY (or SAMEORIGIN), or add frame-ancestors to your Content-Security-Policy.",
    evaluate: (h) => {
      const xfo = header(h, "x-frame-options");
      const csp = header(h, "content-security-policy") ?? "";
      const passed = !!xfo || /frame-ancestors/i.test(csp);
      return { passed, detail: xfo ? `X-Frame-Options: ${xfo}` : undefined };
    },
  },
  {
    id: "referrer",
    label: "Referrer Policy",
    points: 10,
    severity: "low",
    howToFix:
      "Add a Referrer-Policy header, e.g. strict-origin-when-cross-origin.",
    evaluate: (h) => {
      const v = header(h, "referrer-policy");
      return { passed: !!v, detail: v ?? undefined };
    },
  },
  {
    id: "permissions",
    label: "Permissions Policy",
    points: 10,
    severity: "low",
    howToFix:
      "Add a Permissions-Policy header to lock down powerful browser features you don't use.",
    evaluate: (h) => {
      const v = header(h, "permissions-policy");
      return { passed: !!v, detail: v ? v.slice(0, 120) : undefined };
    },
  },
  {
    id: "https",
    label: "HTTPS enforced",
    points: 10,
    severity: "medium",
    howToFix:
      "Serve the site over HTTPS and 301-redirect all plain HTTP requests to the HTTPS version.",
    evaluate: (_h, ctx) => {
      const isHttps = ctx.finalUrl.startsWith("https:");
      if (ctx.httpRedirectsToHttps === null) {
        // Couldn't probe port 80; award if already HTTPS but note the gap.
        return {
          passed: isHttps,
          detail: isHttps ? "HTTPS active (HTTP redirect not verifiable)" : undefined,
        };
      }
      return { passed: isHttps && ctx.httpRedirectsToHttps };
    },
  },
];

async function probeHttpRedirect(url: string): Promise<boolean | null> {
  try {
    const http = new URL(url);
    http.protocol = "http:";
    const res = await safeFetch(http.toString(), {
      method: "HEAD",
      maxRedirects: 0,
      timeoutMs: 4000,
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location") ?? "";
      return new URL(loc, http.toString()).protocol === "https:";
    }
    return false;
  } catch {
    return null; // port 80 closed / unreachable — inconclusive
  }
}

const DISCLOSURE_HEADERS = ["server", "x-powered-by", "x-aspnet-version"];

export async function runSecurity(
  url: string,
  timeoutMs = 12_000
): Promise<{ result: SecurityResult; findings: Finding[] }> {
  const primary = await safeFetch(url, { method: "GET", timeoutMs });
  const httpRedirectsToHttps = await probeHttpRedirect(primary.finalUrl);
  const ctx: Ctx = { finalUrl: primary.finalUrl, httpRedirectsToHttps };

  const checks: SecurityCheckResult[] = [];
  const findings: Finding[] = [];
  let score = 0;

  for (const spec of CHECKS) {
    const { passed, detail } = spec.evaluate(primary.headers, ctx);
    const earned = passed ? spec.points : 0;
    score += earned;
    checks.push({
      id: spec.id,
      label: spec.label,
      points: spec.points,
      earned,
      passed,
      detail,
    });

    findings.push(
      makeFinding({
        id: `sec-${spec.id}`,
        category: "security",
        severity: passed ? "info" : spec.severity,
        title: passed ? `${spec.label} in place` : `Missing ${spec.label}`,
        description: passed
          ? `${spec.label} is configured correctly.`
          : `${spec.label} is missing or misconfigured, which weakens the site's defenses.`,
        detail,
        howToFix: passed ? undefined : spec.howToFix,
        impact: passed ? 0 : spec.points / 100,
        source: "security",
      })
    );
  }

  // Informational disclosures (no point impact).
  const disclosures: string[] = [];
  for (const name of DISCLOSURE_HEADERS) {
    const v = primary.headers.get(name);
    if (v) {
      const line = `${name}: ${v}`.slice(0, 120);
      disclosures.push(line);
      findings.push(
        makeFinding({
          id: `sec-disclosure-${name}`,
          category: "security",
          severity: "info",
          title: `Server discloses ${name}`,
          description:
            "This response header reveals software/version details that make targeted attacks easier. It doesn't lower your score, but it's worth removing.",
          detail: line,
          howToFix: `Strip or obscure the ${name} response header at your server/CDN.`,
          impact: 0,
          source: "security",
        })
      );
    }
  }

  return {
    result: { score, status: "ok", checks, disclosures },
    findings,
  };
}
