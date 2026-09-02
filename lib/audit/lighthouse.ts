/**
 * Local Lighthouse runner — replaces the old PageSpeed Insights API call.
 *
 * Runs the real open-source Lighthouse against a headless Chrome we launch
 * ourselves. No API key, no quota, no external service. The report object it
 * produces (`runnerResult.lhr`) is the same shape PSI returned, so the parsing
 * lives untouched in lib/audit/lhr.ts.
 *
 * Both `lighthouse` and its config are ESM-only, so they're loaded with dynamic
 * `import()` and marked external in next.config.mjs — that keeps webpack from
 * trying to bundle them into the server chunk.
 */

import { withChrome } from "@/lib/audit/chrome";
import { parseLhr, LhrShapeError, type ParsedLhr } from "@/lib/audit/lhr";
import type { Finding, StrategyResult, Strategy } from "@/lib/audit/types";

/** Raised when Lighthouse can't analyze the URL (blocked bot, timeout, crash). */
export class LighthouseError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "LighthouseError";
  }
}

export interface LighthouseOutcome {
  strategy: Strategy;
  result: StrategyResult;
  screenshot?: string;
  findings: Finding[];
}

type LighthouseFn = (
  url: string,
  flags: Record<string, unknown>,
  config?: unknown
) => Promise<{ lhr: any } | undefined>;

let cachedRunner: LighthouseFn | null = null;
let cachedDesktopConfig: unknown = null;

async function loadLighthouse(): Promise<LighthouseFn> {
  if (cachedRunner) return cachedRunner;
  const mod: any = await import("lighthouse");
  const fn = (mod.default ?? mod) as LighthouseFn;
  if (typeof fn !== "function") {
    throw new LighthouseError(
      "lh_module",
      "The lighthouse module didn't load correctly on this host."
    );
  }
  cachedRunner = fn;
  return fn;
}

async function loadDesktopConfig(): Promise<unknown> {
  if (cachedDesktopConfig) return cachedDesktopConfig;
  const mod: any = await import("lighthouse/core/config/desktop-config.js");
  cachedDesktopConfig = mod.default ?? mod;
  return cachedDesktopConfig;
}

/**
 * Bounds how long THIS function's own promise waits before giving up on the
 * caller's behalf. `withChrome` (below) is passed this same timeout and is
 * what actually guarantees the Chrome process gets killed and its
 * concurrency slot freed on a hang — that must live inside `withChrome`,
 * since a timeout out here only stops US from waiting, it can't reach in and
 * clean up a still-running inner promise. This wrapper exists so a caller of
 * `runLighthouse` gets a timely rejection even in the (should be impossible)
 * case the two timeouts somehow drift out of sync.
 */
function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new LighthouseError(
          "lh_timeout",
          "Lighthouse timed out analyzing the page."
        )
      );
    }, ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

/**
 * How long Lighthouse waits for the PAGE to finish loading before it gives up
 * and scores what it has. Deliberately well under the outer deadline.
 *
 * This must NOT be stretched toward the total budget. Page load is only the
 * first phase — Lighthouse still needs to run every audit afterwards. Setting
 * this to (budget - 15s) meant a heavy site like github.com spent nearly the
 * whole budget waiting to load and then hit the outer deadline mid-scoring, so
 * a site that was merely slow reported as completely unauditable. Capping the
 * wait lets a slow page still produce a real (if unflattering) score.
 */
const MAX_WAIT_FOR_LOAD_MS = 45_000;

export async function runLighthouse(
  url: string,
  strategy: Strategy,
  timeoutMs = 120_000
): Promise<LighthouseOutcome> {
  const runner = await loadLighthouse();
  const config =
    strategy === "desktop" ? await loadDesktopConfig() : undefined;

  let parsed: ParsedLhr;
  try {
    parsed = await withDeadline(
      withChrome(async (port) => {
        const runnerResult = await runner(
          url,
          {
            port,
            output: "json",
            logLevel: "error",
            // Leave category selection at the default: in Lighthouse 13 that's
            // exactly performance / accessibility / best-practices / seo.
            // Never let the load wait eat the audit phase — see the constant.
            maxWaitForLoad: Math.min(MAX_WAIT_FOR_LOAD_MS, Math.max(15_000, timeoutMs / 2)),
          },
          config
        );

        if (!runnerResult?.lhr) {
          throw new LighthouseError(
            "lh_no_result",
            "Lighthouse returned no report for this URL."
          );
        }

        // A runtimeError means Chrome reached the page but the run is void
        // (DNS failure, redirect loop, bot wall). Surfacing its scores would be
        // dishonest — they'd all be 0.
        const runtimeError = runnerResult.lhr.runtimeError;
        if (runtimeError?.code && runtimeError.code !== "NO_ERROR") {
          throw new LighthouseError(
            "lh_runtime",
            runtimeError.message ??
              "Lighthouse couldn't load this page (the site may be blocking automated browsers)."
          );
        }

        return parseLhr(runnerResult.lhr);
      }, timeoutMs),
      timeoutMs
    );
  } catch (err) {
    if (err instanceof LighthouseError) throw err;
    if (err instanceof LhrShapeError) {
      throw new LighthouseError("lh_no_categories", err.message);
    }
    throw new LighthouseError(
      "lh_failed",
      (err as Error)?.message ??
        "Lighthouse failed to analyze this page."
    );
  }

  return {
    strategy,
    result: parsed.result,
    screenshot: parsed.screenshot,
    findings: parsed.findings,
  };
}
