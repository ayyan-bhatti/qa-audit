import type { NextRequest } from "next/server";

/** Best-effort client IP behind a reverse proxy (Railway, Vercel, etc.). */
export function clientIp(req: NextRequest | Request): string {
  const headers = "headers" in req ? req.headers : new Headers();
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "127.0.0.1";
}
