import { env } from "@/lib/env";

// Single-password admin gate (NOT a user system). The cookie holds an HMAC of a
// fixed message keyed by ADMIN_PASSWORD — never the password itself. Uses Web
// Crypto so it runs in both edge middleware and node route handlers.

export const ADMIN_COOKIE = "sa_admin";
const MESSAGE = "siteauditor-admin-session-v1";

function b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(password: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return b64url(sig);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** The session token for the configured password, or null if unconfigured. */
export async function sessionToken(): Promise<string | null> {
  if (!env.adminPassword) return null;
  return hmac(env.adminPassword, MESSAGE);
}

/** True if the supplied password matches ADMIN_PASSWORD (constant-time). */
export async function passwordMatches(password: string): Promise<boolean> {
  if (!env.adminPassword) return false;
  // Compare via HMAC to keep it constant-time and avoid leaking length.
  const [a, b] = await Promise.all([
    hmac(password, MESSAGE),
    hmac(env.adminPassword, MESSAGE),
  ]);
  return safeEqual(a, b);
}

/** True if the cookie token is valid for the configured password. */
export async function verifyToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const expected = await sessionToken();
  if (!expected) return false;
  return safeEqual(token, expected);
}
