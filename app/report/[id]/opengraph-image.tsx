import { readFile } from "fs/promises";
import { join } from "path";
import { ImageResponse } from "next/og";

import { getAudit } from "@/lib/store/audit-store";
import { getScoreColor } from "@/lib/report/score-color";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SiteAuditor report card";

// Load the font from an absolute path. @vercel/og's bundled default font breaks
// on Windows paths containing a space, so we always supply our own.
async function loadFont(): Promise<Buffer> {
  return readFile(join(process.cwd(), "assets/og/noto-sans-regular.ttf"));
}

// The shared score card — the product's best growth loop.
export default async function OpengraphImage({
  params,
}: {
  params: { id: string };
}) {
  const [record, fontData] = await Promise.all([getAudit(params.id), loadFont()]);
  const score = record?.overallScore ?? null;
  const host = record?.host ?? "siteauditor";
  const color = score === null ? "#8b93a1" : getScoreColor(score).hex;
  const verdict = record?.verdict ?? "A credit score for your website.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0d12",
          padding: 80,
          fontFamily: "Noto Sans",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 20,
              height: 20,
              borderRadius: 999,
              background: "#00ffc6",
              boxShadow: "0 0 24px #00ffc6",
            }}
          />
          <div style={{ color: "#c2c8d0", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
            SiteAuditor
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 56 }}>
          <div
            style={{
              display: "flex",
              width: 300,
              height: 300,
              borderRadius: 999,
              border: `16px solid ${color}`,
              alignItems: "center",
              justifyContent: "center",
              color,
              fontSize: 140,
              fontWeight: 800,
            }}
          >
            {score === null ? "—" : score}
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 560 }}>
            <div style={{ color: "#6b7280", fontSize: 28 }}>Report card for</div>
            <div style={{ color: "#f0f2f5", fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>
              {host}
            </div>
            <div style={{ color: "#8b93a1", fontSize: 30, marginTop: 20, lineHeight: 1.35 }}>
              {verdict}
            </div>
          </div>
        </div>

        <div style={{ color: "#6b7280", fontSize: 26 }}>
          Performance · Accessibility · SEO · Security
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Noto Sans", data: fontData, weight: 400, style: "normal" }],
    }
  );
}
