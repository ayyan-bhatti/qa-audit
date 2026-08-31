"use client";

import { useCallback, useRef, useState } from "react";

import { AUDIT_STEPS } from "@/lib/audit/steps";
import type {
  AuditRecord,
  CategoryResult,
  CheckKey,
  LinksResult,
  MetricValue,
  PartialResult,
  ProgressEvent,
  SecurityResult,
} from "@/lib/audit/types";

export type StepStatus = "pending" | "running" | "done" | "failed";

export interface RunStep {
  key: CheckKey;
  label: string;
  status: StepStatus;
}

export type RunStatus = "idle" | "running" | "done" | "error";

/** Per-module state the results UI renders skeletons and cards from. */
export type ModuleStatus = "pending" | "ready" | "failed";

/**
 * Results accumulated from `partial` events while the audit is still running.
 * Lets the page show a finished Security card at ~3s instead of holding
 * everything back until Lighthouse returns ~30s later.
 */
export interface PartialResults {
  security?: { result: SecurityResult; category: CategoryResult };
  links?: LinksResult;
  lighthouse?: {
    performance: CategoryResult;
    accessibility: CategoryResult;
    seo: CategoryResult;
    bestPractices: CategoryResult;
    metrics: MetricValue[];
    screenshot?: string;
  };
}

export interface AuditRunState {
  status: RunStatus;
  steps: RunStep[];
  error: string | null;
  result: { id: string; record: AuditRecord } | null;
  /** True when the result came straight from cache (no scan was run). */
  cached: boolean;
  partial: PartialResults;
  /** Elapsed ms in the Lighthouse phase, from server heartbeats. */
  elapsedMs: number;
  /** How long that phase usually takes, for an honest progress hint. */
  typicalMs: number;
}

function initialSteps(): RunStep[] {
  return AUDIT_STEPS.map((s) => ({ ...s, status: "pending" }));
}

function initialState(): AuditRunState {
  return {
    status: "idle",
    steps: initialSteps(),
    error: null,
    result: null,
    cached: false,
    partial: {},
    elapsedMs: 0,
    typicalMs: 30_000,
  };
}

function applyPartial(prev: PartialResults, r: PartialResult): PartialResults {
  switch (r.key) {
    case "security":
      return { ...prev, security: { result: r.security, category: r.category } };
    case "links":
      return { ...prev, links: r.links };
    case "lighthouse":
      return {
        ...prev,
        lighthouse: {
          performance: r.categories.performance,
          accessibility: r.categories.accessibility,
          seo: r.categories.seo,
          bestPractices: r.bestPractices,
          metrics: r.metrics,
          screenshot: r.screenshot,
        },
      };
  }
}

/**
 * Drives POST /api/audit and parses the SSE stream into live step + module
 * state. Returns the audit id + record on success so callers can route to the
 * report.
 */
export function useAuditRun() {
  const [state, setState] = useState<AuditRunState>(initialState);
  const running = useRef(false);

  const reset = useCallback(() => {
    running.current = false;
    setState(initialState());
  }, []);

  const run = useCallback(
    async (
      url: string,
      opts: {
        force?: boolean;
        email?: string;
        device?: "mobile" | "desktop" | "both";
      } = {}
    ): Promise<{ id: string; record: AuditRecord } | null> => {
      if (running.current) return null;
      running.current = true;

      setState({ ...initialState(), status: "running" });

      const setStep = (key: CheckKey, status: StepStatus) =>
        setState((prev) => ({
          ...prev,
          steps: prev.steps.map((s) => (s.key === key ? { ...s, status } : s)),
        }));

      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url,
            force: opts.force ?? false,
            email: opts.email || undefined,
            device: opts.device ?? "mobile",
          }),
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => null);
          const message =
            data?.message ??
            data?.error ??
            "Something went wrong starting the audit. Please try again.";
          setState((p) => ({ ...p, status: "error", error: message }));
          running.current = false;
          return null;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let outcome: { id: string; record: AuditRecord } | null = null;

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let sep: number;
          while ((sep = buffer.indexOf("\n\n")) >= 0) {
            const frame = buffer.slice(0, sep);
            buffer = buffer.slice(sep + 2);
            const dataLine = frame.split("\n").find((l) => l.startsWith("data:"));
            if (!dataLine) continue;

            let evt: ProgressEvent;
            try {
              evt = JSON.parse(dataLine.slice(5).trim());
            } catch {
              continue;
            }

            if (evt.type === "check") {
              setStep(evt.key, evt.status);
            } else if (evt.type === "tick") {
              setState((p) => ({
                ...p,
                elapsedMs: evt.elapsedMs,
                typicalMs: evt.typicalMs,
              }));
            } else if (evt.type === "partial") {
              setState((p) => ({
                ...p,
                partial: applyPartial(p.partial, evt.result),
              }));
            } else if (evt.type === "done") {
              outcome = { id: evt.id, record: evt.record };
              setState((p) => ({
                ...p,
                status: "done",
                cached: !!evt.cached,
                steps: p.steps.map((s) =>
                  s.status === "pending" || s.status === "running"
                    ? { ...s, status: "done" }
                    : s
                ),
                result: outcome,
              }));
            } else if (evt.type === "error") {
              setState((p) => ({ ...p, status: "error", error: evt.message }));
            }
          }
        }

        running.current = false;
        return outcome;
      } catch {
        setState((p) => ({
          ...p,
          status: "error",
          error: "Network error — check your connection and try again.",
        }));
        running.current = false;
        return null;
      }
    },
    []
  );

  return { ...state, run, reset };
}
