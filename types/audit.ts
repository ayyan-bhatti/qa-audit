/**
 * Shared audit types. These mirror the `audits` table (see project schema) and
 * are used across the API, the worker, and the report UI.
 */

export type AuditStatus = "queued" | "running" | "completed" | "failed";

export type IssueSeverity = "critical" | "high" | "medium" | "low";

export type AuditCategory =
  | "performance"
  | "accessibility"
  | "seo"
  | "security";

export type Viewport = "mobile" | "tablet" | "desktop";

export interface AuditIssue {
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  /** Plain-English description of what's wrong. */
  description: string;
  /** Plain-English guidance on how to fix it (shown in the report). */
  howToFix?: string;
}

export interface AuditScreenshot {
  viewport: Viewport;
  url: string;
}

export interface CategoryScores {
  performance: number;
  accessibility: number;
  seo: number;
  security: number;
}

export interface AuditResult {
  id: string;
  url: string;
  status: AuditStatus;
  /** Weighted 0-100 score, or null while queued/running. */
  overallScore: number | null;
  scores: CategoryScores;
  screenshots: AuditScreenshot[];
  issues: AuditIssue[];
  createdAt: string;
  completedAt: string | null;
}

export const CATEGORY_META: Record<
  AuditCategory,
  { label: string; weight: number }
> = {
  performance: { label: "Performance", weight: 0.3 },
  accessibility: { label: "Accessibility", weight: 0.3 },
  seo: { label: "SEO", weight: 0.2 },
  security: { label: "Security", weight: 0.2 },
};
