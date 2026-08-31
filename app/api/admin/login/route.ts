import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { ADMIN_COOKIE, passwordMatches, sessionToken } from "@/lib/admin/auth";
import { checkLoginRateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request-ip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  // Checked before parsing the body: a brute-force script shouldn't get free
  // password-guessing attempts just because the rate limit only kicked in
  // after the JSON parse.
  const rate = await checkLoginRateLimit(clientIp(req));
  if (!rate.ok) {
    const mins = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 60000));
    return Response.json(
      { ok: false, error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const password =
    typeof (body as { password?: unknown })?.password === "string"
      ? (body as { password: string }).password
      : "";

  if (!env.adminPassword) {
    return Response.json(
      { ok: false, error: "Admin isn't configured — set ADMIN_PASSWORD." },
      { status: 503 }
    );
  }

  if (!(await passwordMatches(password))) {
    return Response.json({ ok: false, error: "Incorrect password." }, { status: 401 });
  }

  const token = await sessionToken();
  cookies().set(ADMIN_COOKIE, token!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return Response.json({ ok: true });
}
