/**
 * Headless Chrome lifecycle for local Lighthouse runs.
 *
 * Deliberately thin and driver-shaped: everything Lighthouse needs is "a debug
 * port on a browser that's alive right now". Today that's a system Chrome
 * launched by chrome-launcher (dev machine or VPS). If this ever moves behind a
 * remote worker, `withChrome` is the only seam that changes.
 *
 * Two invariants this file exists to guarantee:
 *   1. Chrome is ALWAYS killed, including on throw — a leaked headless Chrome
 *      pins ~400MB and a few of them take the box down.
 *   2. Only one Chrome runs at a time. Lighthouse is CPU-bound and its
 *      performance score is a measurement of the machine as much as the site;
 *      concurrent runs make every score wrong, not just slow.
 */

import { launch, type LaunchedChrome } from "chrome-launcher";

import { env } from "@/lib/env";

/** Raised when Chrome itself can't start — distinct from "the audit failed". */
export class ChromeLaunchError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "ChromeLaunchError";
  }
}

/**
 * Baseline flags. `--no-sandbox` / `--disable-dev-shm-usage` are the standard
 * headless-server pair: most VPS images either run the app as root (where the
 * sandbox refuses to start) or ship a 64MB /dev/shm that Chrome overruns and
 * crashes on. They're omitted on desktop OSes, where neither applies and the
 * sandbox is worth keeping.
 */
function baseFlags(): string[] {
  const flags = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    "--mute-audio",
    // Deterministic viewport-independent runs; Lighthouse applies its own
    // emulation on top of this.
    "--window-size=1350,940",
  ];
  if (process.platform === "linux") {
    flags.push("--no-sandbox", "--disable-dev-shm-usage");
  }
  return flags;
}

// A promise chain used as a mutex: each caller awaits the previous run's
// settlement before launching. Serializes across the whole process.
let queue: Promise<unknown> = Promise.resolve();

async function launchChrome(): Promise<LaunchedChrome> {
  try {
    return await launch({
      chromeFlags: baseFlags(),
      // Honors CHROME_PATH automatically; this is the explicit override.
      chromePath: env.chromePath,
      // Chrome occasionally needs a beat on a cold, small VPS.
      maxConnectionRetries: 5,
    });
  } catch (err) {
    const detail = (err as Error)?.message ?? "";
    throw new ChromeLaunchError(
      "chrome_launch_failed",
      `Couldn't start headless Chrome${detail ? `: ${detail}` : "."}. ` +
        "Install Chrome/Chromium on this host, or set CHROME_PATH to its binary."
    );
  }
}

/**
 * Runs `fn` against a freshly launched Chrome, serialized against every other
 * caller, and tears the browser down no matter how `fn` exits.
 */
export function withChrome<T>(fn: (port: number) => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const chrome = await launchChrome();
    try {
      return await fn(chrome.port);
    } finally {
      // Never let a teardown failure mask the real error from `fn`.
      try {
        await chrome.kill();
      } catch {
        /* already dead, or unkillable — nothing useful to do here */
      }
    }
  });

  // Keep the chain alive even when this run rejects, so one failure doesn't
  // permanently wedge the queue for every subsequent audit.
  queue = run.catch(() => {});
  return run;
}
