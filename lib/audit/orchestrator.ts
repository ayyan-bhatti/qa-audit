import { generateAuditId } from "@/lib/audit/id";
import { runLighthouse } from "@/lib/audit/lighthouse";
import { runSecurity } from "@/lib/audit/security";
import { runBrokenLinks } from "@/lib/audit/broken-links";
import { runSiteInfo } from "@/lib/audit/site-info";
import { auditCacheKey } from "@/lib/audit/cache-key";
import { calculateOverall, verdictFor } from "@/lib/scoring/calculate-score";
import { sortFindings } from "@/lib/audit/findings";
import type {
  AuditRecord,
  CategoryResult,
  CategorySet,
  Finding,
  LinksResult,
  ProgressEvent,
  SecurityResult,
  SiteInfoResult,
  SourceStatus,
  StrategyResult,
} from "@/lib/audit/types";

const UNAVAILABLE: CategoryResult = { score: null, status: "unavailable" };

/**
 * Observed wall-clock for a local Lighthouse run on a modest box: ~25-35s for a
 * simple page, longer for heavy ones. Sent to the client purely so the waiting
 * state can say something truthful about how long this usually takes.
 */
const TYPICAL_LIGHTHOUSE_MS = 30_000;
const TICK_INTERVAL_MS = 1_000;

interface RunOptions {
  includeDesktop?: boolean;
  onProgress?: (event: ProgressEvent) => void;
}

/**
 * Await a module without letting its failure fail the whole audit — one dead
 * source degrades its own category, never the report.
 *
 * The reason is logged rather than swallowed: when this runs on your own box, a
 * module quietly returning "unavailable" with no explanation anywhere is the
 * single most annoying thing to debug.
 */
async function settle<T>(label: string, p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (err) {
    console.error(
      `[audit] ${label} failed:`,
      (err as Error)?.message ?? err
    );
    return null;
  }
}

export async function runAudit(
  url: URL,
  opts: RunOptions = {}
): Promise<AuditRecord> {
  const { includeDesktop = false, onProgress = () => {} } = opts;
  const href = url.toString();
  const host = url.hostname.replace(/^www\./, "");
  const id = generateAuditId();
  const createdAt = new Date().toISOString();

  const emit = (event: ProgressEvent) => {
    try {
      onProgress(event);
    } catch {
      /* progress is best-effort */
    }
  };

  const track = <T>(
    key: "pagespeed" | "security" | "links",
    p: Promise<T>
  ): Promise<T> =>
    p.then(
      (v) => {
        emit({ type: "check", key, status: "done", label: "" });
        return v;
      },
      (e) => {
        emit({ type: "check", key, status: "failed", label: "" });
        throw e;
      }
    );

  emit({ type: "check", key: "fetch", status: "running", label: "Fetching the page" });
  emit({ type: "check", key: "pagespeed", status: "running", label: "Running Lighthouse" });
  emit({ type: "check", key: "security", status: "running", label: "Checking security headers" });
  emit({ type: "check", key: "links", status: "running", label: "Crawling links" });

  /**
   * Phase 1: the two cheap network modules, in parallel with each other but
   * BEFORE Chrome starts.
   *
   * They used to run concurrently with Lighthouse, which was free when
   * Lighthouse lived on Google's servers and is actively harmful now that it
   * runs here. Two reasons to go first:
   *   - Their timeouts are short (seconds). A local Lighthouse run pins the CPU,
   *     and on a small VPS that contention alone was enough to time them out and
   *     report a perfectly healthy site as "unavailable".
   *   - Lighthouse's performance score is partly a measurement of this machine.
   *     Doing our own HTTP fetches and HTML parsing during the run adds noise to
   *     a number we're asking people to trust.
   *
   * Costs a few seconds of wall clock; the UI gets its first real card sooner,
   * because these now land at ~3s instead of at the end.
   */
  const securityP = track("security", runSecurity(href, 15_000));
  const linksP = track("links", runBrokenLinks(href));
  // Extra free detail (meta tags, robots/sitemap, TLS, tech stack) — fast
  // enough to ride along in this same phase. No dedicated progress step: it's
  // supplementary, not part of the core "watch it work" narrative, so it just
  // shows up whenever the finished record does.
  const siteInfoP = runSiteInfo(href);

  const findings: Finding[] = [];

  // --- Security (our own header scorer) ---
  // Emitted the moment it lands, so the card is readable while Lighthouse runs.
  let security: SecurityResult;
  let securityStatus: SourceStatus;
  const securityR = await settle("security", securityP);
  // The security module performs the primary GET of the page, so its outcome is
  // what resolves the "fetching the page" step.
  emit({
    type: "check",
    key: "fetch",
    status: securityR ? "done" : "failed",
    label: "",
  });
  if (securityR) {
    security = securityR.result;
    findings.push(...securityR.findings);
    securityStatus = "ok";
    emit({
      type: "partial",
      result: {
        key: "security",
        security,
        category: { score: security.score, status: "ok" },
      },
    });
  } else {
    security = { score: 0, status: "unavailable", checks: [], disclosures: [] };
    securityStatus = "unavailable";
  }

  // --- Broken links ---
  let links: LinksResult;
  let linksStatus: SourceStatus;
  const linksR = await settle("links", linksP);
  if (linksR) {
    links = linksR.result;
    findings.push(...linksR.findings);
    linksStatus = "ok";
    emit({ type: "partial", result: { key: "links", links } });
  } else {
    links = { status: "unavailable", checked: 0, broken: [] };
    linksStatus = "unavailable";
  }

  // --- Extra site info (meta/robots/SSL/tech-stack) ---
  let siteInfo: SiteInfoResult | undefined;
  let siteInfoStatus: SourceStatus;
  const siteInfoR = await settle("site-info", siteInfoP);
  if (siteInfoR) {
    siteInfo = siteInfoR.result;
    findings.push(...siteInfoR.findings);
    siteInfoStatus = siteInfoR.result.status;
  } else {
    siteInfoStatus = "unavailable";
  }

  // --- Phase 2: Lighthouse (performance / accessibility / SEO + best practices)
  // The expensive one: launches Chrome and has the machine to itself.
  let categories: CategorySet;
  let bestPractices: CategoryResult;
  let metrics: AuditRecord["metrics"];
  let checkedCounts: AuditRecord["checkedCounts"];
  let warnings: AuditRecord["warnings"];
  let screenshot: string | undefined;
  let pagespeedStatus: SourceStatus;

  const lighthouseStartedAt = Date.now();
  // Heartbeat so the client can show elapsed time against a typical run, rather
  // than a spinner that gives no sense of whether 30 more seconds are coming.
  const ticker = setInterval(() => {
    emit({
      type: "tick",
      elapsedMs: Date.now() - lighthouseStartedAt,
      typicalMs: TYPICAL_LIGHTHOUSE_MS,
    });
  }, TICK_INTERVAL_MS);

  let lighthouseR: Awaited<ReturnType<typeof runLighthouse>> | null;
  try {
    lighthouseR = await settle(
      "lighthouse",
      track("pagespeed", runLighthouse(href, "mobile", 120_000))
    );
  } finally {
    clearInterval(ticker);
  }

  if (lighthouseR) {
    categories = {
      performance: lighthouseR.result.categories.performance,
      accessibility: lighthouseR.result.categories.accessibility,
      seo: lighthouseR.result.categories.seo,
      security: { score: security.score, status: securityStatus },
    };
    bestPractices = lighthouseR.result.bestPractices;
    metrics = lighthouseR.result.metrics;
    checkedCounts = lighthouseR.result.checkedCounts;
    warnings = lighthouseR.result.warnings;
    screenshot = lighthouseR.screenshot;
    pagespeedStatus = "ok";
    findings.push(...lighthouseR.findings);
    emit({
      type: "partial",
      result: {
        key: "lighthouse",
        categories: {
          performance: categories.performance,
          accessibility: categories.accessibility,
          seo: categories.seo,
        },
        bestPractices,
        metrics,
        screenshot,
      },
    });
  } else {
    categories = {
      performance: { ...UNAVAILABLE },
      accessibility: { ...UNAVAILABLE },
      seo: { ...UNAVAILABLE },
      security:
        securityStatus === "ok"
          ? { score: security.score, status: "ok" }
          : { ...UNAVAILABLE },
    };
    bestPractices = { ...UNAVAILABLE };
    metrics = [];
    pagespeedStatus = "unavailable";
  }

  // Desktop means a second full Chrome run. Off by default and run last — the
  // report offers it on demand rather than doubling every audit's cost up front.
  // Skipped entirely if mobile already failed: whatever made this site
  // unreachable/too-slow for headless Chrome applies just as much to the
  // desktop pass, so trying anyway just spends another ~120s failing the same
  // way — turning an honest ~120s failure into a pointless ~240s one.
  const desktopOutcome =
    includeDesktop && pagespeedStatus === "ok"
      ? await settle(
          "lighthouse:desktop",
          runLighthouse(href, "desktop", 120_000)
        )
      : null;
  const desktop: StrategyResult | null = desktopOutcome
    ? desktopOutcome.result
    : null;

  emit({ type: "check", key: "scoring", status: "running", label: "Scoring" });
  // Lighthouse carries 80% of the weight (perf + a11y + seo). Without it there's
  // no honest overall, so leave it null rather than surfacing a security-only 0.
  const overallScore = pagespeedStatus === "ok" ? calculateOverall(categories) : null;
  const verdict = verdictFor(overallScore);
  emit({ type: "check", key: "scoring", status: "done", label: "" });

  const anyAvailable =
    pagespeedStatus === "ok" || securityStatus === "ok" || linksStatus === "ok";

  const completedAt = new Date().toISOString();

  return {
    id,
    url: href,
    urlKey: auditCacheKey(url),
    host,
    status: anyAvailable ? "completed" : "failed",
    createdAt,
    completedAt,
    lastCheckedAt: completedAt,
    overallScore,
    categories,
    bestPractices,
    metrics,
    checkedCounts,
    warnings,
    screenshot,
    desktop,
    security,
    links,
    siteInfo,
    findings: sortFindings(findings),
    sources: {
      pagespeed: pagespeedStatus,
      security: securityStatus,
      links: linksStatus,
      siteInfo: siteInfoStatus,
    },
    verdict,
  };
}
