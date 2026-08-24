"use client";

import { Check, Loader2, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { RunStep } from "@/lib/audit/use-audit-run";

export function AuditProgress({ steps }: { steps: RunStep[] }) {
  return (
    <ul className="mx-auto flex max-w-sm flex-col gap-2.5 text-left">
      {steps.map((step) => (
        <li key={step.key} className="flex items-center gap-3 text-sm">
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
              step.status === "done" && "border-brand/40 bg-brand/10 text-brand-ink",
              step.status === "running" && "border-brand/40 text-brand-ink",
              step.status === "failed" && "border-score-poor/40 text-score-poor-ink",
              step.status === "pending" && "border-border text-fg-muted"
            )}
          >
            {step.status === "done" && <Check className="h-3 w-3" aria-hidden />}
            {step.status === "running" && (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
            )}
            {step.status === "failed" && <X className="h-3 w-3" aria-hidden />}
            {step.status === "pending" && (
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
            )}
          </span>
          <span
            className={cn(
              "transition-colors",
              step.status === "pending" ? "text-fg-muted" : "text-fg-secondary",
              step.status === "failed" && "text-score-poor-ink"
            )}
          >
            {step.label}
            {step.status === "failed" && " — unavailable"}
          </span>
        </li>
      ))}
    </ul>
  );
}
