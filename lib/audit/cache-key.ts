/**
 * Canonical cache key for an audited URL.
 *
 * Real Lighthouse runs cost ~30s of pinned CPU, so the cache has to actually
 * hit: `Example.com`, `example.com/`, and `https://www.example.com` must all
 * resolve to one key or every visitor pays for a fresh run of the same site.
 *
 * What's normalized, and why it's safe:
 *   - host lowercased          — DNS is case-insensitive.
 *   - leading `www.` dropped   — effectively always the same site.
 *   - default port dropped     — :443/:80 are implied by the scheme.
 *   - fragment dropped         — never sent to the server.
 *   - trailing slash dropped   — `/about/` and `/about` are the same page.
 *   - query params sorted      — order carries no meaning; keeps keys stable.
 *
 * What's deliberately NOT normalized:
 *   - the scheme. An http-only site scores differently from an https one (our
 *     security module keys directly off it), so http and https stay separate.
 *   - the query string itself. `?product=2` is a different page.
 */
export function auditCacheKey(url: URL | string): string {
  const u = typeof url === "string" ? new URL(url) : new URL(url.toString());

  const scheme = u.protocol.toLowerCase().replace(":", "");
  const host = u.hostname.toLowerCase().replace(/^www\./, "");

  const isDefaultPort =
    !u.port ||
    (scheme === "https" && u.port === "443") ||
    (scheme === "http" && u.port === "80");
  const port = isDefaultPort ? "" : `:${u.port}`;

  const path = u.pathname.replace(/\/+$/, "");

  const params = [...u.searchParams.entries()].sort(([a], [b]) =>
    a === b ? 0 : a < b ? -1 : 1
  );
  const query = params.length
    ? `?${params.map(([k, v]) => `${k}=${v}`).join("&")}`
    : "";

  return `${scheme}://${host}${port}${path}${query}`;
}
