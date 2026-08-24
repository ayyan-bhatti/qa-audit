import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { ADMIN_COOKIE, passwordMatches, sessionToken } from "@/lib/admin/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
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
