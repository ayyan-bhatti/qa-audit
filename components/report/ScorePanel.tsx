"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Smartphone, Monitor, Loader2, AlertTriangle } from "lucide-react";

import { cn } from "@/lib/utils";
import { useAuditRun } from "@/lib/audit/use-audit-run";
import { getScoreColor } from "@/lib/report/score-color";
import { modulesFor } from "@/lib/report/modules";
import { calculateOverall, verdictFor } from "@/lib/scoring/calculate-score";
import type {
  AuditRecord,
  CategorySet,
  MetricValue,
  Strategy,
  StrategyResult,
} from "@/lib/audit/types";
import { ScoreGauge } from "@/components/report/ScoreGauge";
import { ModuleCard } from "@/components/report/ModuleCard";

type DesktopStatus = "idle" | "loading" | "ready" | "unavailable";

export function ScorePanel({
  record,
  initialStrategy = "mobile",
}: {
  record: AuditRecord;
  initialStrategy?: Strategy;
}) {
  const router = useRouter();
  /**
   * Retry for a module that couldn't be measured. There's no per-module rerun
   * to offer: one Lighthouse run produces performance, accessibility and SEO
   * together, so "retry" is necessarily a fresh full scan — the same thing the
   * header's Re-scan does, surfaced on the card that actually failed.
   */
  const { status: rescanStatus, run: rescan } = useAuditRun();
  const rescanning = rescanStatus === "running";

  const retry = async () => {
    const outcome = await rescan(record.url, { force: true });
    if (outcome) {
      router.push(`/report/${outcome.id}`);
      router.refresh();
    }
  };

  const [strategy, setStrategy] = useState<Strategy>(initialStrategy);
  const [desktop, setDesktop] = useState<StrategyResult | null>(record.desktop ?? null);
  const [desktopStatus, setDesktopStatus] = useState<DesktopStatus>(
    record.desktop ? "ready" : initialStrategy === "desktop" ? "unavailable" : "idle"
  );

  const loadDesktop = async () => {
    setStrategy("desktop");
    if (desktop || desktopStatus === "loading") return;
    setDesktopStatus("loading");
    try {
      const res = await fetch(`/api/audit/${record.id}/desktop`, { method: "POST" });
      const data = await res.json();
      if (data.ok && data.desktop) {
        setDesktop(data.desktop as StrategyResult);
        setDesktopStatus("ready");
      } else {
        setDesktopStatus("unavailable");
      }
    } catch {
      setDesktopStatus("unavailable");
    }
  };

  const showingDesktop = strategy === "desktop" && desktop;

  // Security is strategy-independent (our own scan), so it always comes from the
  // primary record even when viewing desktop Lighthouse numbers.
  const activeCategories: CategorySet = showingDesktop
    ? {
        performance: desktop!.categories.performance,
        accessibility: desktop!.categories.accessibility,
        seo: desktop!.categories.seo,
        security: record.categories.security,
      }
    : record.categories;

  // Only show an overall when Lighthouse actually ran for that strategy —
  // otherwise it'd be a misleading security-only number. Mobile trusts the
  // stored score (already null when Lighthouse was unavailable); desktop is
  // guarded by its own performance status.
  let overall: number | null;
  if (showingDesktop) {
    overall =
      desktop!.categories.performance.status === "ok"
        ? calculateOverall(activeCategories)
        : null;
  } else {
    overall = record.overallScore;
  }
  const metrics: MetricValue[] = showingDesktop ? desktop!.metrics : record.metrics;
  // Lighthouse's own warning that this specific run may be unreliable — most
  // often a page with a continuous animation/video loop that never goes idle,
  // which can also drag metrics like Total Blocking Time to nonsensical
  // values. Surfaced so a skewed score reads as "this page is unusual," not
  // "this tool is broken."
  const activeWarnings = showingDesktop ? desktop!.warnings : record.warnings;
  const verdict = verdictFor(overall);
  const overallColor = overall !== null ? getScoreColor(overall) : null;

  const modules = modulesFor({
    ...record,
    categories: activeCategories,
    // Keep the denominators with the strategy actually on screen.
    checkedCounts: showingDesktop
      ? desktop!.checkedCounts ?? record.checkedCounts
      : record.checkedCounts,
  });

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-6 shadow-elev-2 sm:p-8">
      {/* Strategy toggle */}
      <div className="mb-8 flex justify-center">
        <div
          role="tablist"
          aria-label="Device strategy"
          className="inline-flex rounded-full border border-border bg-surface-2 p-1"
        >
          <button
            role="tab"
            aria-selected={strategy === "mobile"}
            onClick={() => setStrategy("mobile")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              strategy === "mobile"
                ? "bg-surface-1 text-fg shadow-elev-1"
                : "text-fg-muted hover:text-fg"
            )}
          >
            <Smartphone className="h-4 w-4" aria-hidden />
            Mobile
          </button>
          <button
            role="tab"
            aria-selected={strategy === "desktop"}
            onClick={loadDesktop}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              strategy === "desktop"
                ? "bg-surface-1 text-fg shadow-elev-1"
                : "text-fg-muted hover:text-fg"
            )}
          >
            {desktopStatus === "loading" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Monitor className="h-4 w-4" aria-hidden />
            )}
            Desktop
          </button>
        </div>
      </div>

      {!!activeWarnings?.length && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-score-poor-ink/30 bg-score-poor-ink/5 px-4 py-3 text-left text-sm text-fg-secondary">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-score-poor-ink"
            aria-hidden
          />
          <div>
            <p className="font-medium text-fg">
              Lighthouse flagged this run as unreliable
            </p>
            <p className="mt-0.5 text-fg-muted">
              {activeWarnings[0]} This usually happens on pages with a
              continuous animation, video, or 3D scene that never goes idle —
              the score below may not reflect real-world performance.
              Re-scanning won&apos;t change that for this kind of page.
            </p>
          </div>
        </div>
      )}
      {strategy === "desktop" && desktopStatus === "unavailable" && (
        <p className="mb-6 rounded-xl border border-border bg-surface-2 px-4 py-3 text-center text-sm text-fg-muted">
          Desktop Lighthouse scores are unavailable for this run — showing
          mobile below instead.
        </p>
      )}
      {strategy === "desktop" && desktopStatus === "loading" ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <ScoreGauge value={null} pending size={140} strokeWidth={11} />
          <p className="text-sm font-medium text-fg-secondary">
            Running the desktop pass…
          </p>
          <p className="max-w-xs text-xs text-fg-muted">
            This launches a second Lighthouse run and usually takes about 30
            seconds.
          </p>
        </div>
      ) : (
        <>
          {/* Overall — the single loudest element on the page. */}
          <div className="flex flex-col items-center gap-4 text-center">
            <ScoreGauge value={overall} size={208} strokeWidth={15} />
            <div>
              <p
                className={cn(
                  "text-sm font-bold uppercase tracking-[0.18em]",
                  overallColor ? overallColor.text : "text-fg-muted"
                )}
              >
                {overallColor ? overallColor.label : "Not scored"}
              </p>
              <p className="mx-auto mt-2 max-w-md text-[0.9375rem] font-normal leading-relaxed text-fg-secondary">
                {verdict}
              </p>
            </div>
          </div>

          {/* Module cards. The heading is visually redundant — the four cards
              are self-evident — but each card is an <h3>, so without an <h2>
              here the document jumps h1 -> h3 and screen-reader users lose the
              outline. Caught by scripts/a11y-audit.mjs. */}
          <h2 className="sr-only">Category scores</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {modules.map((m, i) => (
              <ModuleCard
                key={m.key}
                module={m}
                index={i}
                onRetry={retry}
                retrying={rescanning}
                showDetails={!showingDesktop}
              />
            ))}
          </div>
        </>
      )}

      {/* Core Web Vitals */}
      {metrics.length > 0 && (
        <div className="mt-8 border-t border-hairline pt-6">
          <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-fg-muted">
            Core Web Vitals
          </h3>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {metrics.map((m, i) => {
              const color =
                m.score === null ? null : getScoreColor(Math.round(m.score * 100));
              return (
                <div
                  key={m.id}
                  className="stagger-item rounded-xl border border-border bg-surface-2/60 p-4"
                  style={{ ["--stagger-i" as string]: i }}
                >
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        color ? "" : "bg-fg-muted"
                      )}
                      style={color ? { backgroundColor: color.hex } : undefined}
                      aria-hidden
                    />
                    {m.id.toUpperCase()}
                  </dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums text-fg">
                    {m.display}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
}
