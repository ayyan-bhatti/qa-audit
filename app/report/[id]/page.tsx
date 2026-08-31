import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAudit } from "@/lib/store/audit-store";
import { isValidAuditId } from "@/lib/audit/id";
import { ReportView } from "@/components/report/ReportView";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  if (!isValidAuditId(params.id)) return { title: "Report not found" };
  const record = await getAudit(params.id);
  if (!record) return { title: "Report not found" };

  const score = record.overallScore;
  const title = `${record.host} scored ${score ?? "—"}/100`;
  const description = record.verdict;

  return {
    title,
    description,
    // Report pages are shareable but not worth indexing (one per audit).
    robots: { index: false, follow: true },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { view?: string };
}) {
  if (!isValidAuditId(params.id)) notFound();
  const record = await getAudit(params.id);
  if (!record) notFound();
  const initialStrategy = searchParams.view === "desktop" ? "desktop" : "mobile";
  return <ReportView record={record} initialStrategy={initialStrategy} />;
}
