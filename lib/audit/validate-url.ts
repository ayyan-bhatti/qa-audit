import { promises as dns } from "dns";
import ipaddr from "ipaddr.js";
import { z } from "zod";

/** User-facing input error — safe to surface verbatim. */
export class AuditInputError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "AuditInputError";
  }
}

export const auditRequestSchema = z.object({
  url: z.string().trim().min(1, "Enter a URL").max(2048),
  /** Re-scan: skip the cached result and pay for a fresh Lighthouse run. */
  force: z.boolean().optional().default(false),
  /** Free-audit email capture — optional so cached/re-scan calls still work. */
  email: z.string().trim().email().max(200).optional(),
  /** Which Lighthouse strategy to surface. "desktop"/"both" also run desktop
   *  up front instead of leaving it for the report page's on-demand toggle. */
  device: z.enum(["mobile", "desktop", "both"]).optional().default("mobile"),
});

/** Normalize raw user input into an absolute http(s) URL, or throw. */
export function normalizeUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AuditInputError("empty", "Enter a website URL to audit.");
  }
  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new AuditInputError("invalid", `"${raw}" isn't a valid URL.`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AuditInputError(
      "scheme",
      "Only http and https URLs can be audited."
    );
  }
  if (parsed.username || parsed.password) {
    throw new AuditInputError(
      "credentials",
      "URLs with embedded credentials can't be audited."
    );
  }
  if (!parsed.hostname.includes(".")) {
    throw new AuditInputError(
      "hostname",
      "That doesn't look like a public website address."
    );
  }
  return parsed;
}

const BLOCKED_HOST_SUFFIXES = [
  ".local",
  ".internal",
  ".localhost",
  ".test",
  ".example",
  ".invalid",
];

function isPublicIp(ip: string): boolean {
  let addr: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    addr = ipaddr.parse(ip);
  } catch {
    return false;
  }
  if (addr.kind() === "ipv6") {
    const v6 = addr as ipaddr.IPv6;
    if (v6.isIPv4MappedAddress()) {
      return v6.toIPv4Address().range() === "unicast";
    }
  }
  return addr.range() === "unicast";
}

/**
 * SSRF guard: resolve the host and reject anything that points at a private,
 * loopback, link-local, or otherwise internal address. Run this before any
 * server-side fetch of a user-supplied URL, and on every redirect hop.
 */
export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/\.$/, "");

  if (host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new AuditInputError("blocked", "That address can't be audited.");
  }

  // Literal IP hosts: check directly.
  if (ipaddr.isValid(host)) {
    if (!isPublicIp(host)) {
      throw new AuditInputError("blocked", "Private/internal addresses can't be audited.");
    }
    return;
  }

  let records: { address: string }[];
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new AuditInputError(
      "dns",
      "Couldn't resolve that domain. Check the spelling and that the site is public."
    );
  }
  if (records.length === 0 || !records.every((r) => isPublicIp(r.address))) {
    throw new AuditInputError("blocked", "That domain resolves to a private/internal address.");
  }
}

/** Full validation: normalize + host safety. Returns the safe absolute URL. */
export async function validatePublicUrl(raw: string): Promise<URL> {
  const url = normalizeUrl(raw);
  await assertPublicHost(url.hostname);
  return url;
}
