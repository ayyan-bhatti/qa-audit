import type { CategorySet } from "@/lib/audit/types";

export const CATEGORY_WEIGHTS = {
  performance: 0.3,
  accessibility: 0.3,
  seo: 0.2,
  security: 0.2,
} as const;

const KEYS = ["performance", "accessibility", "seo", "security"] as const;

/**
 * Weighted average of available categories. If a source is unavailable, its
 * weight drops out and the rest are renormalized so the overall still reflects
 * what we could measure. Returns null only when nothing was measurable.
 */
export function calculateOverall(categories: CategorySet): number | null {
  let weighted = 0;
  let totalWeight = 0;
  for (const key of KEYS) {
    const c = categories[key];
    if (c.status === "ok" && typeof c.score === "number") {
      weighted += c.score * CATEGORY_WEIGHTS[key];
      totalWeight += CATEGORY_WEIGHTS[key];
    }
  }
  if (totalWeight === 0) return null;
  return Math.round(weighted / totalWeight);
}

/** One-line verdict in the product's voice. */
export function verdictFor(score: number | null): string {
  if (score === null) return "We couldn't fully score this site — the details below explain why.";
  if (score >= 90) return "Excellent — this site is in better shape than most of the web.";
  if (score >= 75) return "Solid. A few targeted fixes and you're in great shape.";
  if (score >= 50) return "Middling — the essentials are shaky. Start with the fix-first list.";
  if (score >= 25) return "Rough. There are real problems here that are costing you users.";
  return "Critical — fix this before you send anyone to it.";
}
