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
 *   2. At most `env.maxConcurrentChrome` Chromes run at a time. Lighthouse is
 *      CPU-bound and its performance score is somewhat a measurement of the
 *      machine as much as the site, so unbounded concurrency would make
 *      every score noisier — but a hard limit of exactly 1 (the original
 *      design) meant one slow or hung audit serialized every other
 *      visitor's request behind it, which only became visible once this
 *      stopped being single-user local testing and started getting real
 *      concurrent traffic.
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

// A counting semaphore bounding concurrent Chrome instances across the whole
// process. `active` tracks how many are currently running; callers past the
// limit queue on the oldest in-flight slot's promise.
let active = 0;
const waiters: (() => void)[] = [];

async function acquireSlot(): Promise<void> {
  if (active < env.maxConcurrentChrome) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waiters.push(resolve));
  active++;
}

function releaseSlot(): void {
  active--;
  const next = waiters.shift();
  if (next) next();
}

/**
 * Races `p` against a timer WITHOUT cancelling `p` itself — `p` keeps running
 * in the background even after this rejects. That's fine (even necessary) for
 * a caller that just wants to stop waiting, but it means a timeout alone can
 * never be the thing that frees a held resource. See `withChrome` below for
 * why that distinction matters here specifically.
 */
function raceTimeout<T>(p: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(onTimeout()), ms);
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

const LAUNCH_TIMEOUT_MS = 30_000;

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
 * Runs `fn` against a freshly launched Chrome — bounded to
 * `env.maxConcurrentChrome` concurrent instances, queueing past that — and
 * tears the browser down no matter how `fn` exits.
 *
 * `timeoutMs` bounds `fn` itself, enforced IN HERE rather than left to the
 * caller. That distinction is the whole point: a caller-side timeout (e.g.
 * `Promise.race` in lighthouse.ts) stops the caller from waiting, but does
 * nothing to free this function's Chrome instance or concurrency slot if
 * `fn` never actually returns — a single genuinely hung run would then
 * permanently pin one slot forever, and with a small concurrency limit,
 * a small number of hangs is enough to wedge every future audit behind a
 * queue that never drains. Racing the timeout HERE, inside the same
 * try/finally that kills Chrome and releases the slot, guarantees cleanup
 * fires no matter how `fn` behaves.
 */
export async function withChrome<T>(
  fn: (port: number) => Promise<T>,
  timeoutMs = 130_000
): Promise<T> {
  await acquireSlot();
  let chrome: LaunchedChrome | null = null;
  try {
    chrome = await raceTimeout(
      launchChrome(),
      LAUNCH_TIMEOUT_MS,
      () => new ChromeLaunchError("chrome_launch_timeout", "Chrome took too long to start.")
    );
    const port = chrome.port;
    return await raceTimeout(
      fn(port),
      timeoutMs,
      () => new ChromeLaunchError("chrome_run_timeout", "Timed out waiting for Chrome.")
    );
  } finally {
    if (chrome) {
      // kill() is synchronous (sends a kill signal, doesn't wait for exit) —
      // nothing here can hang. Just don't let a throw mask the real error.
      try {
        chrome.kill();
      } catch {
        /* already dead, or unkillable — nothing more to do */
      }
    }
    // Released even if launchChrome() itself threw or timed out, so neither
    // failure mode can leak a permanently-held slot.
    releaseSlot();
  }
}
