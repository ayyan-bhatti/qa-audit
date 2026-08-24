import { assertPublicHost, AuditInputError } from "@/lib/audit/validate-url";

const DEFAULT_UA =
  "Mozilla/5.0 (compatible; SiteAuditorBot/1.0; +https://siteauditor.app)";

export interface SafeFetchOptions {
  method?: "GET" | "HEAD";
  timeoutMs?: number;
  maxRedirects?: number;
  /** Read and return the body (capped). Off by default. */
  readBody?: boolean;
  maxBytes?: number;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SafeResponse {
  finalUrl: string;
  status: number;
  headers: Headers;
  redirected: boolean;
  bodyText?: string;
  contentType: string | null;
}

/** Combine an external signal with an internal timeout into one controller. */
function withTimeout(timeoutMs: number, external?: AbortSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener("abort", () => controller.abort(external.reason), { once: true });
  }
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.length;
        if (total >= maxBytes) break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(concat(chunks, maxBytes));
}

function concat(chunks: Uint8Array[], cap: number): Uint8Array {
  const out = new Uint8Array(Math.min(cap, chunks.reduce((n, c) => n + c.length, 0)));
  let off = 0;
  for (const c of chunks) {
    if (off >= out.length) break;
    const slice = c.subarray(0, out.length - off);
    out.set(slice, off);
    off += slice.length;
  }
  return out;
}

/**
 * Fetch a user-supplied URL safely: follows redirects manually, re-validates
 * the host on every hop (SSRF), enforces a timeout, and caps the body read.
 */
export async function safeFetch(
  input: string,
  opts: SafeFetchOptions = {}
): Promise<SafeResponse> {
  const {
    method = "GET",
    timeoutMs = 10_000,
    maxRedirects = 5,
    readBody = false,
    maxBytes = 2_000_000,
    headers = {},
    signal,
  } = opts;

  let current = input;
  let redirected = false;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const url = new URL(current);
    await assertPublicHost(url.hostname);

    const { signal: sig, clear } = withTimeout(timeoutMs, signal);
    let res: Response;
    try {
      res = await fetch(current, {
        method,
        redirect: "manual",
        signal: sig,
        headers: {
          "user-agent": DEFAULT_UA,
          accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          ...headers,
        },
      });
    } finally {
      clear();
    }

    // Manual redirect handling with per-hop revalidation. When the redirect
    // budget is exhausted (e.g. maxRedirects: 0), return the 3xx response as-is
    // so callers can inspect the hop (used for the HTTP->HTTPS check).
    const isRedirect =
      res.status >= 300 && res.status < 400 && !!res.headers.get("location");
    if (isRedirect && hop < maxRedirects) {
      const next = new URL(res.headers.get("location")!, current).toString();
      res.body?.cancel().catch(() => {});
      current = next;
      redirected = true;
      continue;
    }

    const contentType = res.headers.get("content-type");
    let bodyText: string | undefined;
    if (readBody) {
      bodyText = await readCapped(res, maxBytes);
    } else {
      res.body?.cancel().catch(() => {});
    }

    return {
      finalUrl: res.url || current,
      status: res.status,
      headers: res.headers,
      redirected,
      bodyText,
      contentType,
    };
  }

  throw new AuditInputError("redirects", "The site redirected too many times.");
}
