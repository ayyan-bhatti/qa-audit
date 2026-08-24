"use client";

import { useState } from "react";
import { AlertTriangle, Check, ChevronDown, RotateCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { getScoreColor } from "@/lib/report/score-color";
import { severityLabel } from "@/lib/report/severity";
import type { ModuleView } from "@/lib/report/modules";
import { ScoreGauge } from "@/components/report/ScoreGauge";

interface ModuleCardProps {
  module: ModuleView;
  /** Position in the grid, drives the staggered entrance. */
  index: number;
  /** Shown on a failed module so the user can ask for a fresh attempt. */
  onRetry?: () => void;
  retrying?: boolean;
  /**
   * Whether issue counts and the issue list belong to the score being shown.
   * False for the desktop strategy: desktop reruns Lighthouse for the scores
   * but we only persist findings for the mobile pass, so pairing a desktop
   * score with mobile issue counts would be quietly wrong. The card then shows
   * the score and what the module inspects, and stays silent on specifics.
   */
  showDetails?: boolean;
}

export function ModuleCard({
  module,
  index,
  onRetry,
  retrying = false,
  showDetails = true,
}: ModuleCardProps) {
  /**
   * Two independent inputs, OR'd together:
   *   hovered — pointer is over the card (the requested hover-to-expand).
   *   pinned  — an explicit toggle, for keyboard and touch, where hover never
   *             fires and the panel would otherwise be unreachable.
   *
   * They have to be separate. With one shared flag, moving the pointer to the
   * button already opened the card, so the click that followed read as a toggle
   * and closed it — the panel could never be opened by clicking at all.
   */
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;

  const { status, score } = module;
  const color = score !== null ? getScoreColor(score) : null;

  return (
    <div
      className="stagger-item group relative"
      style={{ ["--stagger-i" as string]: index }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        className={cn(
          "flex h-full flex-col rounded-2xl border bg-surface-1 p-5 shadow-elev-1",
          "transition-all duration-300 ease-expo",
          "group-hover:-translate-y-0.5 group-hover:shadow-elev-2",
          "focus-within:-translate-y-0.5 focus-within:shadow-elev-2",
          status === "failed" ? "border-border" : color?.border ?? "border-border"
        )}
      >
        <div className="flex items-start gap-4">
          <ScoreGauge
            value={status === "ready" ? score : null}
            pending={status === "pending"}
            size={72}
            strokeWidth={6}
          />

          <div className="min-w-0 flex-1">
            {/* Typography hierarchy: name is the heaviest thing in the card,
                description drops two steps in both size and weight. */}
            <h3 className="text-base font-bold leading-tight tracking-tight text-fg">
              {module.label}
            </h3>
            <p className="mt-1 text-[0.8125rem] font-normal leading-snug text-fg-muted">
              {module.description}
            </p>

            {status === "ready" && color && (
              <p className={cn("mt-2 text-xs font-semibold", color.text)}>
                {color.label}
                {/* Only claim a count when we actually have one — a category
                    that reports no checks says nothing rather than "0". */}
                {showDetails && module.checkedCount > 0 && (
                  <span className="font-normal text-fg-muted">
                    {" · "}
                    {module.issueCount === 0
                      ? `${module.checkedCount} checks passed`
                      : `${module.issueCount} of ${module.checkedCount} need attention`}
                  </span>
                )}
              </p>
            )}

            {status === "pending" && (
              <p className="mt-2 text-xs font-medium text-fg-muted">
                Measuring…
              </p>
            )}

            {status === "failed" && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
                <AlertTriangle
                  className="h-3.5 w-3.5 text-score-ok-ink"
                  aria-hidden
                />
                Unable to audit this site
              </p>
            )}
          </div>
        </div>

        {/* Failure gets a retry, never a fabricated score. */}
        {status === "failed" && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className={cn(
              "mt-4 inline-flex self-start items-center justify-center gap-1.5 rounded-lg border border-border",
              "px-3 py-1.5 text-xs font-semibold text-fg-secondary transition-colors",
              "hover:bg-surface-2 disabled:opacity-60"
            )}
          >
            <RotateCw
              className={cn("h-3.5 w-3.5", retrying && "animate-spin")}
              aria-hidden
            />
            {retrying ? "Retrying…" : "Retry"}
          </button>
        )}

        {/* Expanding detail. Grid-rows 0fr -> 1fr animates to the content's own
            height without hardcoding one. `open` is driven by hover, and the
            button keeps it reachable by keyboard and on touch, where there is
            no hover at all. */}
        {status !== "pending" && (
          <>
            <button
              type="button"
              aria-expanded={open}
              // No onFocus handler: focus fires before click, so setting
              // pinned there meant the click immediately toggled it back off.
              // Keyboard activation (Enter/Space) already routes through onClick.
              onClick={() => setPinned((v) => !v)}
              className={cn(
                "mt-4 inline-flex items-center gap-1 self-start text-xs font-medium",
                "text-fg-muted transition-colors hover:text-brand-ink"
              )}
            >
              What we checked
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-300",
                  open && "rotate-180"
                )}
                aria-hidden
              />
            </button>

            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-expo",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden">
                <div className="mt-3 border-t border-hairline pt-3">
                  <p className="text-xs leading-relaxed text-fg-secondary">
                    {module.checks}
                  </p>

                  {!showDetails ? (
                    <p className="mt-3 text-xs text-fg-muted">
                      Specific issues are listed for the mobile run.
                    </p>
                  ) : module.topIssues.length > 0 ? (
                    <ul className="mt-3 space-y-1.5">
                      {module.topIssues.map((issue) => (
                        <li
                          key={issue.id}
                          className="flex items-start gap-2 text-xs leading-snug"
                        >
                          <span
                            className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-score-poor"
                            aria-hidden
                          />
                          <span className="min-w-0 text-fg-secondary">
                            <span className="font-medium text-fg">
                              {issue.title}
                            </span>
                            <span className="text-fg-muted">
                              {" · "}
                              {severityLabel(issue.severity)}
                            </span>
                          </span>
                        </li>
                      ))}
                      {module.issueCount > module.topIssues.length && (
                        <li className="pl-3.5 text-xs text-fg-muted">
                          +{module.issueCount - module.topIssues.length} more
                          below
                        </li>
                      )}
                    </ul>
                  ) : status === "ready" ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-score-great-ink">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      No issues found
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
