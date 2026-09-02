import * as tls from "tls";
import * as cheerio from "cheerio";

import { safeFetch } from "@/lib/http/safe-fetch";
import { assertPublicHost } from "@/lib/audit/validate-url";
import { makeFinding } from "@/lib/audit/findings";
import type {
  Finding,
  MetaInfo,
  RobotsInfo,
  SiteInfoResult,
  SourceStatus,
  SslInfo,
  TechStackInfo,
} from "@/lib/audit/types";

/**
 * Extra, free detail beyond the four scored categories: social/SEO meta tags,
 * robots.txt + sitemap reachability, TLS certificate health, and a best-effort
 * tech-stack guess. Deliberately informational — these findings use
 * category: "best-practices" (same as broken links) precisely so they never
 * feed into a scored module's issue list and get mistaken for something that
 * moved the 0-100 number.
 */

const EMPTY_META: MetaInfo = {
  title: null,
  titleLength: 0,
  description: null,
  descriptionLength: 0,
  ogTitle: null,
  ogDescription: null,
  ogImage: null,
  twitterCard: null,
  canonical: null,
  favicon: false,
};

const EMPTY_ROBOTS: RobotsInfo = {
  robotsTxtPresent: false,
  robotsTxtBlocksAll: false,
  sitemapPresent: false,
  sitemapUrl: null,
};

const EMPTY_SSL: SslInfo = {
  checked: false,
  valid: false,
  issuer: null,
  validTo: null,
  daysUntilExpiry: null,
};

function text(v: string | undefined | null): string | null {
  const t = v?.trim();
  return t ? t : null;
}

function extractMeta($: cheerio.CheerioAPI): MetaInfo {
  const title = text($("title").first().text());
  const description = text($('meta[name="description"]').attr("content"));
  return {
    title,
    titleLength: title?.length ?? 0,
    description,
    descriptionLength: description?.length ?? 0,
    ogTitle: text($('meta[property="og:title"]').attr("content")),
    ogDescription: text($('meta[property="og:description"]').attr("content")),
    ogImage: text($('meta[property="og:image"]').attr("content")),
    twitterCard: text($('meta[name="twitter:card"]').attr("content")),
    canonical: text($('link[rel="canonical"]').attr("href")),
    favicon: $('link[rel="icon"], link[rel="shortcut icon"]').length > 0,
  };
}

interface TechSignature {
  name: string;
  test: (html: string, headers: Headers) => boolean;
}

// Deliberately conservative signatures — a "fun, useful glance" feature, not
// a comprehensive fingerprinting engine. False positives are worse than gaps.
const TECH_SIGNATURES: TechSignature[] = [
  { name: "WordPress", test: (h) => /wp-content|wp-includes|wp-json/i.test(h) },
  { name: "Shopify", test: (h) => /cdn\.shopify\.com|Shopify\.theme/i.test(h) },
  { name: "Next.js", test: (h) => /\/_next\/static\//i.test(h) },
  { name: "Wix", test: (h) => /static\.wixstatic\.com|_wixCssVersion/i.test(h) },
  { name: "Squarespace", test: (h) => /static\.squarespace\.com/i.test(h) },
  { name: "Webflow", test: (h) => /assets-global\.website-files\.com|data-wf-page/i.test(h) },
  { name: "Framer", test: (h) => /framerusercontent\.com|data-framer-/i.test(h) },
  { name: "Google Analytics", test: (h) => /googletagmanager\.com\/gtag|google-analytics\.com\/analytics\.js/i.test(h) },
  { name: "Google Tag Manager", test: (h) => /googletagmanager\.com\/gtm\.js/i.test(h) },
  { name: "HubSpot", test: (h) => /js\.hs-scripts\.com|hsforms\.net/i.test(h) },
  { name: "Stripe", test: (h) => /js\.stripe\.com/i.test(h) },
  { name: "Intercom", test: (h) => /widget\.intercom\.io/i.test(h) },
  {
    name: "Cloudflare",
    test: (_h, headers) => /cloudflare/i.test(headers.get("server") ?? ""),
  },
  { name: "Vercel", test: (_h, headers) => !!headers.get("x-vercel-id") },
];

function detectTechStack(html: string, headers: Headers): TechStackInfo {
  const detected = TECH_SIGNATURES.filter((s) => s.test(html, headers)).map(
    (s) => s.name
  );
  return { detected };
}

async function checkRobots(baseUrl: string): Promise<RobotsInfo> {
  let robotsTxtPresent = false;
  let robotsTxtBlocksAll = false;
  let declaredSitemap: string | null = null;

  try {
    const res = await safeFetch(new URL("/robots.txt", baseUrl).toString(), {
      method: "GET",
      readBody: true,
      timeoutMs: 5000,
      maxBytes: 100_000,
    });
    if (res.status === 200 && res.bodyText) {
      robotsTxtPresent = true;
      // Crude but effective: a wildcard user-agent block with a bare "Disallow: /".
      const blocks = res.bodyText.split(/\n(?=user-agent:)/i);
      for (const block of blocks) {
        if (!/user-agent:\s*\*/i.test(block)) continue;
        if (/disallow:\s*\/\s*$/im.test(block)) {
          robotsTxtBlocksAll = true;
          break;
        }
      }
      const sitemapMatch = res.bodyText.match(/sitemap:\s*(\S+)/i);
      if (sitemapMatch) declaredSitemap = sitemapMatch[1].trim();
    }
  } catch {
    /* absent/unreachable robots.txt is common and not itself a problem */
  }

  let sitemapUrl = declaredSitemap;
  let sitemapPresent = false;
  try {
    const candidate = sitemapUrl ?? new URL("/sitemap.xml", baseUrl).toString();
    const res = await safeFetch(candidate, { method: "HEAD", timeoutMs: 4000 });
    sitemapPresent = res.status === 200;
    if (sitemapPresent) sitemapUrl = candidate;
  } catch {
    sitemapPresent = false;
  }

  return { robotsTxtPresent, robotsTxtBlocksAll, sitemapPresent, sitemapUrl };
}

async function checkSsl(hostname: string): Promise<SslInfo> {
  try {
    await assertPublicHost(hostname);
  } catch {
    return EMPTY_SSL;
  }

  return new Promise((resolve) => {
    let settled = false;
    const settle = (result: SslInfo) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect(
      {
        host: hostname,
        port: 443,
        servername: hostname,
        timeout: 5000,
        // We read the cert ourselves rather than trust the OS store's
        // pass/fail — `authorized` below still reflects real trust status.
        rejectUnauthorized: false,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const hasCert = cert && Object.keys(cert).length > 0;
        let daysUntilExpiry: number | null = null;
        let validTo: string | null = null;
        if (hasCert && cert.valid_to) {
          validTo = cert.valid_to;
          daysUntilExpiry = Math.round(
            (new Date(cert.valid_to).getTime() - Date.now()) / 86_400_000
          );
        }
        const issuerRaw = hasCert ? cert.issuer?.O ?? cert.issuer?.CN ?? null : null;
        const issuer = Array.isArray(issuerRaw) ? issuerRaw[0] ?? null : issuerRaw;
        settle({
          checked: hasCert,
          valid: socket.authorized,
          issuer,
          validTo,
          daysUntilExpiry,
        });
        socket.end();
      }
    );
    socket.on("error", () => settle(EMPTY_SSL));
    socket.on("timeout", () => {
      socket.destroy();
      settle(EMPTY_SSL);
    });
  });
}

export async function runSiteInfo(
  url: string
): Promise<{ result: SiteInfoResult; findings: Finding[] }> {
  const parsed = new URL(url);
  const findings: Finding[] = [];

  const [pageOutcome, robots, ssl] = await Promise.allSettled([
    safeFetch(url, {
      method: "GET",
      readBody: true,
      maxBytes: 1_500_000,
      timeoutMs: 8000,
    }),
    checkRobots(url),
    parsed.protocol === "https:"
      ? checkSsl(parsed.hostname)
      : Promise.resolve(EMPTY_SSL),
  ]);

  let meta = EMPTY_META;
  let techStack: TechStackInfo = { detected: [] };
  let status: SourceStatus = "unavailable";

  if (
    pageOutcome.status === "fulfilled" &&
    pageOutcome.value.contentType?.includes("html") &&
    pageOutcome.value.bodyText
  ) {
    status = "ok";
    const $ = cheerio.load(pageOutcome.value.bodyText);
    meta = extractMeta($);
    techStack = detectTechStack(pageOutcome.value.bodyText, pageOutcome.value.headers);
  }

  const robotsInfo = robots.status === "fulfilled" ? robots.value : EMPTY_ROBOTS;
  const sslInfo = ssl.status === "fulfilled" ? ssl.value : EMPTY_SSL;

  if (status === "ok") {
    if (!meta.title) {
      findings.push(
        makeFinding({
          id: "site-info-title-missing",
          category: "best-practices",
          severity: "medium",
          title: "Missing page title",
          description:
            "No <title> tag was found — search engines and browser tabs show a blank title.",
          howToFix: "Add a descriptive <title> tag, ideally 50-60 characters.",
          impact: 0.3,
          source: "site-info",
        })
      );
    } else if (meta.titleLength > 60) {
      findings.push(
        makeFinding({
          id: "site-info-title-long",
          category: "best-practices",
          severity: "low",
          title: "Title tag is long",
          description: `The title is ${meta.titleLength} characters — search engines typically truncate it past ~60.`,
          detail: meta.title,
          howToFix: "Shorten the title to under 60 characters.",
          impact: 0.1,
          source: "site-info",
        })
      );
    }

    if (!meta.description) {
      findings.push(
        makeFinding({
          id: "site-info-description-missing",
          category: "best-practices",
          severity: "medium",
          title: "Missing meta description",
          description:
            "No meta description was found, so search engines generate their own snippet from page content.",
          howToFix: "Add a meta description, ideally 120-160 characters.",
          impact: 0.25,
          source: "site-info",
        })
      );
    }

    if (!meta.ogImage) {
      findings.push(
        makeFinding({
          id: "site-info-og-image-missing",
          category: "best-practices",
          severity: "low",
          title: "Missing social preview image",
          description:
            "No og:image tag — links shared on social media or messaging apps won't show a preview image.",
          howToFix: "Add an og:image meta tag pointing to a 1200×630 image.",
          impact: 0.15,
          source: "site-info",
        })
      );
    }

    if (!meta.favicon) {
      findings.push(
        makeFinding({
          id: "site-info-favicon-missing",
          category: "best-practices",
          severity: "low",
          title: "Missing favicon",
          description:
            "No favicon link tag was found — the browser tab shows a generic icon.",
          howToFix: 'Add a <link rel="icon"> tag pointing to an icon file.',
          impact: 0.1,
          source: "site-info",
        })
      );
    }
  }

  if (robotsInfo.robotsTxtBlocksAll) {
    findings.push(
      makeFinding({
        id: "site-info-robots-blocks-all",
        category: "best-practices",
        severity: "critical",
        title: "robots.txt blocks all search engines",
        description:
          "robots.txt disallows every crawler from the entire site — it won't appear in search results at all.",
        howToFix:
          'Remove the blanket "Disallow: /" rule for user-agent * in robots.txt, unless that\'s genuinely intended.',
        impact: 0.9,
        source: "site-info",
      })
    );
  }
  if (!robotsInfo.sitemapPresent) {
    findings.push(
      makeFinding({
        id: "site-info-sitemap-missing",
        category: "best-practices",
        severity: "low",
        title: "No sitemap found",
        description:
          "No sitemap.xml was found (checked robots.txt and the default location) — search engines may take longer to discover every page.",
        howToFix: "Generate a sitemap.xml and reference it in robots.txt.",
        impact: 0.15,
        source: "site-info",
      })
    );
  }

  if (sslInfo.checked && !sslInfo.valid) {
    findings.push(
      makeFinding({
        id: "site-info-ssl-invalid",
        category: "best-practices",
        severity: "critical",
        title: "Invalid SSL certificate",
        description:
          "The site's SSL certificate isn't valid or trusted — browsers show visitors a security warning before they can even reach the page.",
        howToFix:
          "Renew or reissue the certificate through your host or a provider like Let's Encrypt.",
        impact: 0.9,
        source: "site-info",
      })
    );
  } else if (
    sslInfo.checked &&
    sslInfo.daysUntilExpiry !== null &&
    sslInfo.daysUntilExpiry < 30
  ) {
    findings.push(
      makeFinding({
        id: "site-info-ssl-expiring",
        category: "best-practices",
        severity: sslInfo.daysUntilExpiry < 7 ? "high" : "medium",
        title: `SSL certificate expires in ${sslInfo.daysUntilExpiry} day${sslInfo.daysUntilExpiry === 1 ? "" : "s"}`,
        description:
          "When this certificate expires, visitors will see a security warning until it's renewed.",
        howToFix:
          "Renew the certificate before it expires — most hosts auto-renew via Let's Encrypt if configured.",
        impact: sslInfo.daysUntilExpiry < 7 ? 0.6 : 0.3,
        source: "site-info",
      })
    );
  }

  return {
    result: { status, meta, robots: robotsInfo, ssl: sslInfo, techStack },
    findings,
  };
}
