import type { FindingCategory, FindingGroup, Severity } from "@/lib/audit/types";

/**
 * Badge text uses the `-ink` score steps, never the `-mark` ones: these are
 * ~11px labels, where the ring colours drop below 4.5:1 on a light surface.
 * The tinted background/border still use the mark step at low alpha.
 */
export const SEVERITY_META: Record<
  Severity,
  { label: string; badge: string; dot: string }
> = {
  critical: {
    label: "Critical",
    badge: "border-score-poor/40 bg-score-poor/10 text-score-poor-ink",
    dot: "bg-score-poor",
  },
  high: {
    label: "High",
    badge: "border-score-poor/30 bg-score-poor/10 text-score-poor-ink",
    dot: "bg-score-poor",
  },
  medium: {
    label: "Medium",
    badge: "border-score-ok/30 bg-score-ok/10 text-score-ok-ink",
    dot: "bg-score-ok",
  },
  low: {
    label: "Low",
    badge: "border-border bg-surface-2 text-fg-secondary",
    dot: "bg-fg-muted",
  },
  info: {
    label: "Passing",
    badge: "border-score-great/30 bg-score-great/10 text-score-great-ink",
    dot: "bg-score-great",
  },
};

export function severityLabel(severity: Severity): string {
  return SEVERITY_META[severity].label;
}

export const GROUP_META: Record<
  FindingGroup,
  { title: string; blurb: string }
> = {
  "fix-first": {
    title: "Fix first",
    blurb: "High-impact problems costing you users right now.",
  },
  "worth-doing": {
    title: "Worth doing",
    blurb: "Smaller wins that round out the score.",
  },
  passing: {
    title: "Passing",
    blurb: "Checks this site already gets right.",
  },
};

export const CATEGORY_LABEL: Record<FindingCategory, string> = {
  performance: "Performance",
  accessibility: "Accessibility",
  seo: "SEO",
  security: "Security",
  "best-practices": "Best practices",
};
