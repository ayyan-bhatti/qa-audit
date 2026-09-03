/**
 * Pure parser: Lighthouse Result (LHR) -> our StrategyResult + Findings.
 *
 * Deliberately knows nothing about *how* the report was produced. Local
 * Lighthouse (lib/audit/lighthouse.ts) hands us `runnerResult.lhr`, which is the
 * same object shape the PageSpeed Insights API used to return as
 * `json.lighthouseResult` — so this logic is unchanged from the PSI era and any
 * future runner can reuse it as-is.
 */

import { makeFinding, stripMarkdown } from "@/lib/audit/findings";
import type {
  Finding,
  FindingCategory,
  MetricValue,
  Severity,
  StrategyResult,
} from "@/lib/audit/types";

export const LH_CATEGORIES = [
  "performance",
  "accessibility",
  "seo",
  "best-practices",
] as const;

const CATEGORY_LABEL_TO_KEY: Record<string, FindingCategory> = {
  performance: "performance",
  accessibility: "accessibility",
  seo: "seo",
  "best-practices": "best-practices",
};

/**
 * auditRef groups we don't turn into findings:
 *  - `hidden`     — data-only audits (network-requests, metrics, screenshots).
 *                   Some carry a numeric score and would otherwise leak in.
 *  - `metrics`    — the Core Web Vitals, rendered separately by ScorePanel.
 *  - `insights`   — Lighthouse 13 ships these ALONGSIDE the classic
 *                   `diagnostics` audits, largely restating them for the
 *                   DevTools panel. Including both roughly doubles the
 *                   performance findings with near-duplicates, and the insight
 *                   descriptions/details are shaped for that panel rather than
 *                   for plain-English guidance. We keep the classic ones.
 */
const SKIPPED_GROUPS = new Set(["hidden", "metrics", "insights"]);

const METRIC_DEFS: { id: MetricValue["id"]; audit: string; label: string }[] = [
  { id: "lcp", audit: "largest-contentful-paint", label: "Largest Contentful Paint" },
  { id: "cls", audit: "cumulative-layout-shift", label: "Cumulative Layout Shift" },
  { id: "tbt", audit: "total-blocking-time", label: "Total Blocking Time" },
  { id: "fcp", audit: "first-contentful-paint", label: "First Contentful Paint" },
];

export interface ParsedLhr {
  result: StrategyResult;
  screenshot?: string;
  findings: Finding[];
}

/**
 * How many audits each category actually evaluated.
 *
 * This is NOT `findings.length`. Passing zero-weight audits are dropped from
 * the findings list to keep it meaningful, so a category that scores 100 can
 * legitimately produce zero findings — and reporting "0 checks passed" for a
 * perfect score reads as a bug. Counting at the point of evaluation keeps the
 * UI's "N of M" honest.
 */
export type CheckedCounts = Partial<Record<FindingCategory, number>>;

function score100(raw: number | null | undefined): number | null {
  return typeof raw === "number" ? Math.round(raw * 100) : null;
}

function severityFor(score: number, weight: number): Severity {
  if (score >= 0.9) return "info";
  if (score === 0) return weight >= 7 ? "critical" : "high";
  if (score < 0.5) return "high";
  return "medium";
}

function extractDetail(audit: any): string | undefined {
  if (audit?.displayValue) return String(audit.displayValue);
  const items = audit?.details?.items;
  if (Array.isArray(items) && items.length > 0) {
    const first = items[0];
    const sel = first?.node?.selector ?? first?.node?.snippet;
    if (sel) return String(sel).slice(0, 160);
    if (first?.url) return String(first.url).slice(0, 160);
  }
  return undefined;
}

/** Raised when a report exists but carries no usable categories. */
export class LhrShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LhrShapeError";
  }
}

export function parseLhr(lhr: any): ParsedLhr {
  if (!lhr?.categories) {
    throw new LhrShapeError(
      "Lighthouse couldn't analyze this page (the site may be blocking automated tools)."
    );
  }

  const audits: Record<string, any> = lhr.audits ?? {};

  const categories = {
    performance: {
      score: score100(lhr.categories.performance?.score),
      status: "ok" as const,
    },
    accessibility: {
      score: score100(lhr.categories.accessibility?.score),
      status: "ok" as const,
    },
    seo: { score: score100(lhr.categories.seo?.score), status: "ok" as const },
    // security is our own header scorer; Lighthouse has no slot for it.
    security: { score: null, status: "unavailable" as const },
  };
  const bestPractices = {
    score: score100(lhr.categories["best-practices"]?.score),
    status: "ok" as const,
  };

  const metrics: MetricValue[] = METRIC_DEFS.map((def) => {
    const a = audits[def.audit];
    return {
      id: def.id,
      label: def.label,
      numericValue: typeof a?.numericValue === "number" ? a.numericValue : 0,
      display: a?.displayValue ?? "—",
      score: typeof a?.score === "number" ? a.score : null,
    };
  });

  const overallScore =
    typeof lhr.categories.performance?.score === "number"
      ? score100(lhr.categories.performance.score)
      : null;

  // Findings from each category's audit refs.
  const findings: Finding[] = [];
  const seen = new Set<string>();
  const checkedCounts: CheckedCounts = {};

  for (const catLabel of LH_CATEGORIES) {
    const cat = lhr.categories[catLabel];
    if (!cat?.auditRefs) continue;
    const category = CATEGORY_LABEL_TO_KEY[catLabel];
    const maxWeight = Math.max(1, ...cat.auditRefs.map((r: any) => r.weight ?? 0));

    for (const ref of cat.auditRefs) {
      if (ref.group && SKIPPED_GROUPS.has(ref.group)) continue;
      const audit = audits[ref.id];
      if (!audit || typeof audit.score !== "number") continue;
      const key = `${category}:${ref.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      // Counted here, before the passing-audit filter below: this audit was
      // genuinely evaluated whether or not it earns a place in the findings.
      checkedCounts[category] = (checkedCounts[category] ?? 0) + 1;

      const weight = ref.weight ?? 0;
      // Skip zero-weight passing audits to keep the "passing" list meaningful.
      if (audit.score >= 0.9 && weight === 0) continue;

      const severity = severityFor(audit.score, weight);
      const impact = (1 - audit.score) * (0.4 + (0.6 * weight) / maxWeight);

      findings.push(
        makeFinding({
          id: `lh-${ref.id}`,
          category,
          severity,
          title: audit.title,
          description: audit.description ? stripMarkdown(audit.description) : "",
          detail: extractDetail(audit),
          impact,
          source: "lighthouse",
        })
      );
    }
  }

  const screenshotData = audits["final-screenshot"]?.details?.data;
  const screenshot =
    typeof screenshotData === "string" && screenshotData.startsWith("data:")
      ? screenshotData
      : undefined;

  const warnings: string[] | undefined =
    Array.isArray(lhr.runWarnings) && lhr.runWarnings.length > 0
      ? lhr.runWarnings.map(String)
      : undefined;

  return {
    result: { overallScore, categories, bestPractices, metrics, checkedCounts, warnings },
    screenshot,
    findings,
  };
}
