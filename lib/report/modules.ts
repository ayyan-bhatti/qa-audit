/**
 * Derives the per-module view model the results grid renders.
 *
 * Each of the four score rings is backed by a real list of checks and real
 * findings, so the hover/expand panel can say what was actually examined
 * instead of restating the score. Nothing here invents a number: a module with
 * no data reports `status: "failed"` and the UI shows an unavailable state.
 */

import type {
  AuditRecord,
  CategoryResult,
  Finding,
  FindingCategory,
  Severity,
} from "@/lib/audit/types";

export type ModuleKey = "performance" | "accessibility" | "seo" | "security";
export type ModuleStatus = "pending" | "ready" | "failed";

export interface ModuleIssue {
  id: string;
  title: string;
  severity: Severity;
  detail?: string;
}

export interface ModuleView {
  key: ModuleKey;
  label: string;
  /** One line, plain English: what this module measures. */
  description: string;
  /** What a passing run of this module actually inspects. */
  checks: string;
  score: number | null;
  status: ModuleStatus;
  /** Total audits/checks evaluated for this module. */
  checkedCount: number;
  /** How many of those failed. */
  issueCount: number;
  /** The worst few, for the expanded panel. */
  topIssues: ModuleIssue[];
}

const META: Record<
  ModuleKey,
  { label: string; description: string; checks: string; category: FindingCategory }
> = {
  performance: {
    label: "Performance",
    description: "How fast the page loads and becomes usable.",
    checks:
      "Core Web Vitals (LCP, CLS, TBT, FCP) plus render-blocking resources, image sizing, unused CSS and JavaScript.",
    category: "performance",
  },
  accessibility: {
    label: "Accessibility",
    description: "Whether people using assistive tech can actually use it.",
    checks:
      "Colour contrast, alt text, form labels, ARIA usage, heading order, and keyboard/focus behaviour.",
    category: "accessibility",
  },
  seo: {
    label: "SEO",
    description: "Whether search engines can find and understand the page.",
    checks:
      "Title and meta description, crawlability, link text, structured data, mobile viewport, and indexability.",
    category: "seo",
  },
  security: {
    label: "Security",
    description: "The HTTP response headers that defend the site in the browser.",
    checks:
      "Content-Security-Policy, Strict-Transport-Security, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and HTTPS enforcement.",
    category: "security",
  },
};

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const MAX_TOP_ISSUES = 4;

function issuesFor(findings: Finding[], category: FindingCategory): Finding[] {
  return findings.filter(
    (f) => f.category === category && f.severity !== "info"
  );
}

function toIssue(f: Finding): ModuleIssue {
  return { id: f.id, title: f.title, severity: f.severity, detail: f.detail };
}

/**
 * Build one module's view. `status` is driven by the category result, so a
 * module whose source failed shows an unavailable card rather than a zero.
 */
function buildModule(
  key: ModuleKey,
  category: CategoryResult | undefined,
  findings: Finding[],
  checkedCount: number
): ModuleView {
  const meta = META[key];

  if (!category) {
    return {
      key,
      label: meta.label,
      description: meta.description,
      checks: meta.checks,
      score: null,
      status: "pending",
      checkedCount: 0,
      issueCount: 0,
      topIssues: [],
    };
  }

  const failed = category.status === "unavailable" || category.score === null;
  const issues = issuesFor(findings, meta.category).sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      b.impact - a.impact
  );

  return {
    key,
    label: meta.label,
    description: meta.description,
    checks: meta.checks,
    score: failed ? null : category.score,
    status: failed ? "failed" : "ready",
    checkedCount,
    issueCount: issues.length,
    topIssues: issues.slice(0, MAX_TOP_ISSUES).map(toIssue),
  };
}

/** All four modules for a completed record, in display order. */
export function modulesFor(record: AuditRecord): ModuleView[] {
  const counts = countChecked(record);
  return (Object.keys(META) as ModuleKey[]).map((key) =>
    buildModule(key, record.categories[key], record.findings, counts[key])
  );
}

/**
 * Modules built from results streamed mid-run.
 *
 * Deliberately thinner than `modulesFor`: findings are only assembled once the
 * whole audit completes, so a live card shows the ring, the score and what the
 * module inspects — but no issue list. Anything not yet delivered stays
 * `pending` and renders a skeleton rather than a placeholder zero.
 */
export function modulesFromPartial(partial: {
  security?: { category: CategoryResult; result: { checks: unknown[] } };
  lighthouse?: {
    performance: CategoryResult;
    accessibility: CategoryResult;
    seo: CategoryResult;
  };
}): ModuleView[] {
  const blank = (key: ModuleKey): ModuleView => ({
    key,
    label: META[key].label,
    description: META[key].description,
    checks: META[key].checks,
    score: null,
    status: "pending",
    checkedCount: 0,
    issueCount: 0,
    topIssues: [],
  });

  const fromCategory = (key: ModuleKey, cat: CategoryResult | undefined, checked: number): ModuleView => {
    if (!cat) return blank(key);
    const failed = cat.status === "unavailable" || cat.score === null;
    return {
      ...blank(key),
      score: failed ? null : cat.score,
      status: failed ? "failed" : "ready",
      checkedCount: checked,
    };
  };

  return [
    fromCategory("performance", partial.lighthouse?.performance, 0),
    fromCategory("accessibility", partial.lighthouse?.accessibility, 0),
    fromCategory("seo", partial.lighthouse?.seo, 0),
    fromCategory(
      "security",
      partial.security?.category,
      partial.security?.result.checks.length ?? 0
    ),
  ];
}

/**
 * How many distinct checks each module evaluated.
 *
 * Lighthouse reports this directly (`checkedCounts`) because it is NOT the same
 * as the number of findings: passing zero-weight audits never become findings,
 * so a category scoring 100 has zero findings and would otherwise render the
 * nonsense "0 checks passed". Records written before that field existed fall
 * back to counting findings, which is the best they can offer.
 */
function countChecked(record: AuditRecord): Record<ModuleKey, number> {
  const byFindings = (c: FindingCategory) =>
    record.findings.filter((f) => f.category === c).length;
  const counted = (c: FindingCategory) =>
    record.checkedCounts?.[c] ?? byFindings(c);

  return {
    performance: counted("performance"),
    accessibility: counted("accessibility"),
    seo: counted("seo"),
    security: record.security.checks.length,
  };
}
