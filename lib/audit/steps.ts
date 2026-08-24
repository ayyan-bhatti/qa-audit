import type { CheckKey } from "@/lib/audit/types";

/** Ordered checklist shown while an audit streams (labels in the product voice). */
export const AUDIT_STEPS: { key: CheckKey; label: string }[] = [
  { key: "fetch", label: "Fetching the page" },
  { key: "pagespeed", label: "Running Lighthouse" },
  { key: "security", label: "Checking security headers" },
  { key: "links", label: "Crawling links" },
  { key: "scoring", label: "Scoring" },
];
