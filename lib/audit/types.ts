/**
 * Canonical model produced by the audit engine and persisted per id.
 * The compact landing-page card uses the simpler view model in types/audit.ts;
 * the full /report/[id] page (checkpoint 4) renders this record directly.
 */

export type Strategy = "mobile" | "desktop";
export type SourceStatus = "ok" | "unavailable";
export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type FindingCategory =
  | "performance"
  | "accessibility"
  | "seo"
  | "security"
  | "best-practices";

export type FindingGroup = "fix-first" | "worth-doing" | "passing";

export interface Finding {
  id: string;
  category: FindingCategory;
  severity: Severity;
  group: FindingGroup;
  title: string;
  /** Plain-English statement of what's wrong. */
  description: string;
  /** The specific element / header / URL at fault. */
  detail?: string;
  /** Plain-English fix guidance. */
  howToFix?: string;
  /** 0..1 sort weight — higher means fix sooner. */
  impact: number;
  source: "lighthouse" | "security" | "links" | "site-info";
}

export interface MetricValue {
  id: "lcp" | "cls" | "tbt" | "fcp";
  label: string;
  numericValue: number;
  display: string;
  /** 0..1 lighthouse metric score, or null. */
  score: number | null;
}

export interface CategoryResult {
  score: number | null; // 0-100
  status: SourceStatus;
}

export interface CategorySet {
  performance: CategoryResult;
  accessibility: CategoryResult;
  seo: CategoryResult;
  security: CategoryResult;
}

export interface SecurityCheckResult {
  id: string;
  label: string;
  points: number;
  earned: number;
  passed: boolean;
  detail?: string;
}

export interface SecurityResult {
  score: number;
  status: SourceStatus;
  checks: SecurityCheckResult[];
  /** Informational server/x-powered-by disclosures (no point impact). */
  disclosures: string[];
}

export interface BrokenLink {
  url: string;
  status: number | "timeout" | "error";
}

export interface LinksResult {
  status: SourceStatus;
  checked: number;
  broken: BrokenLink[];
}

export interface MetaInfo {
  title: string | null;
  titleLength: number;
  description: string | null;
  descriptionLength: number;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterCard: string | null;
  canonical: string | null;
  favicon: boolean;
}

export interface RobotsInfo {
  robotsTxtPresent: boolean;
  robotsTxtBlocksAll: boolean;
  sitemapPresent: boolean;
  sitemapUrl: string | null;
}

export interface SslInfo {
  /** False if the TLS handshake itself couldn't be probed (e.g. plain HTTP site). */
  checked: boolean;
  valid: boolean;
  issuer: string | null;
  validTo: string | null;
  daysUntilExpiry: number | null;
}

export interface TechStackInfo {
  detected: string[];
}

export interface SiteInfoResult {
  status: SourceStatus;
  meta: MetaInfo;
  robots: RobotsInfo;
  ssl: SslInfo;
  techStack: TechStackInfo;
}

export interface StrategyResult {
  overallScore: number | null;
  categories: CategorySet;
  bestPractices: CategoryResult;
  metrics: MetricValue[];
  /**
   * Audits evaluated per category — the denominator in "2 of 7 need attention".
   * Distinct from findings.length, which excludes passing zero-weight audits.
   * Optional so records stored before this existed still parse.
   */
  checkedCounts?: Partial<Record<FindingCategory, number>>;
  /**
   * Lighthouse's own `runWarnings` — e.g. "the page loaded too slowly to
   * finish within the time limit." Surfaced verbatim rather than dropped:
   * a page with a continuous animation/video loop (common on 3D/WebGL
   * landing pages) can produce a technically-real but wildly skewed score
   * (e.g. a blocking-time metric in the hundreds of seconds) because
   * Lighthouse never sees the page go idle. Without this, that just looks
   * like the tool is broken.
   */
  warnings?: string[];
}

export interface AuditRecord {
  id: string;
  url: string; // normalized, absolute
  /** Canonical cache key for this URL — see lib/audit/cache-key.ts. */
  urlKey: string;
  host: string;
  status: "completed" | "failed";
  createdAt: string;
  completedAt: string;
  /**
   * When the underlying scan actually ran. Equal to `completedAt` on a fresh
   * run; on a cache hit the UI shows this so "last checked" stays truthful
   * rather than implying the numbers were measured just now.
   */
  lastCheckedAt: string;

  /** Headline (mobile). */
  overallScore: number | null;
  categories: CategorySet;
  bestPractices: CategoryResult;
  metrics: MetricValue[];
  /** Audits evaluated per category — see StrategyResult.checkedCounts. */
  checkedCounts?: Partial<Record<FindingCategory, number>>;
  /** Mobile-pass Lighthouse runWarnings — see StrategyResult.warnings. */
  warnings?: string[];
  screenshot?: string; // data: URI from lighthouse final-screenshot

  /** Optional desktop strategy (deferred on tight time budgets). */
  desktop?: StrategyResult | null;

  security: SecurityResult;
  links: LinksResult;
  /** Optional: records written before this existed won't have it. */
  siteInfo?: SiteInfoResult;
  findings: Finding[];

  sources: {
    pagespeed: SourceStatus;
    security: SourceStatus;
    links: SourceStatus;
    /** Optional for the same before-it-existed reason as siteInfo above. */
    siteInfo?: SourceStatus;
  };

  verdict: string;
}

/** Server -> client SSE events emitted while an audit runs. */
export type CheckKey = "fetch" | "pagespeed" | "security" | "links" | "scoring";

/**
 * A module's result delivered the moment it lands, rather than at the end.
 *
 * Security and the link crawl finish in seconds; Lighthouse pins a CPU for ~30.
 * Streaming each one as it completes is what stops the wait feeling broken —
 * the Security card is filled in and readable long before Lighthouse returns.
 *
 * Note Lighthouse resolves performance, accessibility and SEO *together* — one
 * run produces all three — so they arrive as a single partial, not three.
 */
export type PartialResult =
  | {
      key: "security";
      security: SecurityResult;
      category: CategoryResult;
    }
  | { key: "links"; links: LinksResult }
  | {
      key: "lighthouse";
      categories: Omit<CategorySet, "security">;
      bestPractices: CategoryResult;
      metrics: MetricValue[];
      screenshot?: string;
    };

export type ProgressEvent =
  | { type: "check"; key: CheckKey; status: "running" | "done" | "failed"; label: string }
  /**
   * Heartbeat during the Lighthouse phase. Carries elapsed + typical duration
   * so the client can show honest progress; we deliberately don't invent a
   * percentage from a run whose real completion we can't observe.
   */
  | { type: "tick"; elapsedMs: number; typicalMs: number }
  | { type: "partial"; result: PartialResult }
  | { type: "done"; id: string; record: AuditRecord; cached?: boolean }
  | { type: "error"; code: string; message: string };
