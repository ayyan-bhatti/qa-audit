import type { Finding, FindingGroup, Severity } from "@/lib/audit/types";

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const GROUP_RANK: Record<FindingGroup, number> = {
  "fix-first": 0,
  "worth-doing": 1,
  passing: 2,
};

export function groupForSeverity(severity: Severity): FindingGroup {
  if (severity === "critical" || severity === "high") return "fix-first";
  if (severity === "medium" || severity === "low") return "worth-doing";
  return "passing";
}

/** Sort by impact, not by category: group first, then impact, then severity. */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    if (GROUP_RANK[a.group] !== GROUP_RANK[b.group]) {
      return GROUP_RANK[a.group] - GROUP_RANK[b.group];
    }
    if (b.impact !== a.impact) return b.impact - a.impact;
    return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
  });
}

/** Strip Lighthouse's markdown (links, code ticks) down to plain prose. */
export function stripMarkdown(input: string): string {
  return input
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function makeFinding(
  partial: Omit<Finding, "group">
): Finding {
  return { ...partial, group: groupForSeverity(partial.severity) };
}
