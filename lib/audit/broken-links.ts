import * as cheerio from "cheerio";

import { safeFetch } from "@/lib/http/safe-fetch";
import { makeFinding } from "@/lib/audit/findings";
import type { BrokenLink, Finding, LinksResult } from "@/lib/audit/types";

const MAX_LINKS = 20;
const CONCURRENCY = 10;
const PER_LINK_TIMEOUT = 3500;
// Hard ceiling on the whole link-check phase so one slow site can't drag the
// audit out. Whatever's checked by the deadline is what we report.
const LINKS_DEADLINE = 12_000;

function normalizeHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** Collect same-host links from the page (depth 1), deduped and capped. */
function collectLinks(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const base = new URL(baseUrl);
  const seen = new Set<string>();
  const out: string[] = [];

  $("a[href]").each((_, el) => {
    if (out.length >= MAX_LINKS) return false;
    const href = $(el).attr("href");
    if (!href) return;
    const trimmed = href.trim();
    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      /^(mailto:|tel:|javascript:|data:)/i.test(trimmed)
    ) {
      return;
    }
    let resolved: URL;
    try {
      resolved = new URL(trimmed, base);
    } catch {
      return;
    }
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return;
    if (normalizeHost(resolved.hostname) !== normalizeHost(base.hostname)) return;

    resolved.hash = "";
    const key = resolved.toString();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(key);
  });

  return out;
}

async function checkLink(url: string, signal?: AbortSignal): Promise<BrokenLink> {
  try {
    let res = await safeFetch(url, {
      method: "HEAD",
      timeoutMs: PER_LINK_TIMEOUT,
      maxRedirects: 3,
      signal,
    });
    // Some servers reject HEAD — retry with GET.
    if ([403, 405, 501].includes(res.status)) {
      res = await safeFetch(url, {
        method: "GET",
        timeoutMs: PER_LINK_TIMEOUT,
        maxRedirects: 3,
        signal,
      });
    }
    return { url, status: res.status };
  } catch (err) {
    const msg = (err as Error)?.message ?? "";
    return { url, status: /timeout/i.test(msg) ? "timeout" : "error" };
  }
}

async function pool<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
  size: number
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, run));
  return results;
}

export async function runBrokenLinks(
  url: string
): Promise<{ result: LinksResult; findings: Finding[] }> {
  const page = await safeFetch(url, {
    method: "GET",
    readBody: true,
    maxBytes: 1_500_000,
    timeoutMs: 8_000,
  });

  if (!page.contentType || !page.contentType.includes("html") || !page.bodyText) {
    return {
      result: { status: "ok", checked: 0, broken: [] },
      findings: [],
    };
  }

  const links = collectLinks(page.bodyText, page.finalUrl);
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), LINKS_DEADLINE);
  const checked = await pool(
    links,
    (u) => checkLink(u, controller.signal),
    CONCURRENCY
  );
  clearTimeout(deadline);
  const broken = checked.filter(
    (l): l is BrokenLink & { status: number } =>
      typeof l.status === "number" && l.status >= 400
  );

  const findings: Finding[] = broken.map((link) =>
    makeFinding({
      id: `link-${link.url}`,
      category: "best-practices",
      severity: link.status >= 500 ? "high" : "medium",
      title: `Broken link (${link.status})`,
      description: `A same-site link returns HTTP ${link.status}, sending visitors to a dead page.`,
      detail: link.url,
      howToFix: "Fix or remove the link, or set up a redirect to a live page.",
      impact: link.status >= 500 ? 0.5 : 0.35,
      source: "links",
    })
  );

  return {
    result: { status: "ok", checked: checked.length, broken },
    findings,
  };
}
