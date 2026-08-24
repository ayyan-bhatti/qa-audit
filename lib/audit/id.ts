import { randomBytes } from "crypto";

// URL-safe, unambiguous alphabet (no 0/O/1/l/I).
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

/** Short, shareable, hard-to-guess audit id, e.g. "k7m3q9p2xr". */
export function generateAuditId(length = 10): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

const ID_RE = /^[2-9a-z]{6,16}$/;

export function isValidAuditId(id: string): boolean {
  return ID_RE.test(id);
}
