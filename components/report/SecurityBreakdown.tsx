import { Check, X, Info } from "lucide-react";

import { cn } from "@/lib/utils";
import { getScoreColor } from "@/lib/report/score-color";
import type { SecurityResult } from "@/lib/audit/types";

export function SecurityBreakdown({ security }: { security: SecurityResult }) {
  if (security.status === "unavailable") {
    return (
      <div className="rounded-2xl border border-border bg-surface-1 p-6">
        <h3 className="text-h3">Security headers</h3>
        <p className="mt-2 text-sm text-fg-muted">
          We couldn&apos;t reach the site to inspect its response headers.
        </p>
      </div>
    );
  }

  const color = getScoreColor(security.score);

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-6 shadow-elev-1">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-h3">Security headers</h3>
        <span className={cn("font-mono text-sm font-semibold", color.text)}>
          {security.score}/100
        </span>
      </div>

      <ul className="mt-5 divide-y divide-[hsl(var(--hairline)/0.07)]">
        {security.checks.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2.5">
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                c.passed
                  ? "bg-brand/10 text-brand-ink"
                  : "bg-score-poor/10 text-score-poor-ink"
              )}
            >
              {c.passed ? (
                <Check className="h-3 w-3" aria-hidden />
              ) : (
                <X className="h-3 w-3" aria-hidden />
              )}
            </span>
            <span className="flex-1 text-sm text-fg-secondary">{c.label}</span>
            <span className="font-mono text-xs text-fg-muted">
              {c.earned}/{c.points}
            </span>
          </li>
        ))}
      </ul>

      {security.disclosures.length > 0 && (
        <div className="mt-5 rounded-lg border border-hairline bg-surface-2/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <Info className="h-3.5 w-3.5" aria-hidden />
            Informational — version disclosure (no score impact)
          </p>
          <ul className="mt-2 space-y-1">
            {security.disclosures.map((d) => (
              <li key={d} className="break-words font-mono text-xs text-fg-muted">
                {d}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
