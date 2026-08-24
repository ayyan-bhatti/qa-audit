"use client";

import { cn } from "@/lib/utils";
import { modulesFromPartial } from "@/lib/report/modules";
import { ModuleCard } from "@/components/report/ModuleCard";
import { AuditProgress } from "@/components/audit/AuditProgress";
import type { PartialResults, RunStep } from "@/lib/audit/use-audit-run";

interface LiveAuditPanelProps {
  steps: RunStep[];
  partial: PartialResults;
  elapsedMs: number;
  typicalMs: number;
}

/**
 * The waiting state. A local Lighthouse run takes ~30s, which is long enough
 * that a bare spinner reads as "broken", so this shows three things instead:
 *   - real module cards that fill in as results stream (Security lands in a
 *     couple of seconds and is fully readable while Lighthouse still runs),
 *   - elapsed time measured against a typical run, so the wait has a shape,
 *   - the per-check list, so it's clear which step is actually in flight.
 *
 * The progress bar is capped just under full and never completes on its own:
 * we can't observe Lighthouse's true progress, and a bar that sits at 100%
 * while nothing happens is worse than one that's honestly still moving.
 */
export function LiveAuditPanel({
  steps,
  partial,
  elapsedMs,
  typicalMs,
}: LiveAuditPanelProps) {
  const modules = modulesFromPartial(partial);
  const seconds = Math.floor(elapsedMs / 1000);
  const ratio = typicalMs > 0 ? elapsedMs / typicalMs : 0;
  const pct = Math.min(92, Math.round(ratio * 92));
  const overrun = ratio >= 1;

  return (
    <div className="w-full text-left">
      <div className="rounded-2xl border border-border bg-surface-1 p-6 shadow-elev-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-base font-bold tracking-tight text-fg">
            Running full audit…
          </p>
          <p className="font-mono text-xs tabular-nums text-fg-muted">
            {seconds}s
            {!overrun && (
              <span className="text-fg-muted/70">
                {" "}
                / ~{Math.round(typicalMs / 1000)}s
              </span>
            )}
          </p>
        </div>

        <p className="mt-1 text-sm text-fg-muted">
          {overrun
            ? "Taking longer than usual — heavy pages can push past a minute. Still going."
            : "Lighthouse drives a real headless browser, so this takes about half a minute."}
        </p>

        {/* Determinate-looking but honest: capped, and it keeps creeping rather
            than parking at 100%. */}
        <div
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Audit progress"
        >
          <div
            className={cn(
              "h-full rounded-full bg-score-great transition-[width] duration-1000 ease-linear",
              overrun && "animate-pulse-soft"
            )}
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>

        <div className="mt-6">
          <AuditProgress steps={steps} />
        </div>
      </div>

      {/* Module cards fill in as each result streams. */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {modules.map((m, i) => (
          <ModuleCard key={m.key} module={m} index={i} />
        ))}
      </div>
    </div>
  );
}
