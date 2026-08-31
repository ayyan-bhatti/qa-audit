import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getLead } from "@/lib/store/lead-store";
import { LeadDetailView } from "@/components/admin/LeadDetailView";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Lead",
  robots: { index: false, follow: false },
};

export default async function LeadPage({
  params,
}: {
  params: { id: string };
}) {
  const lead = await getLead(params.id);
  if (!lead) notFound();

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to dashboard
        </Link>

        <div className="mt-6">
          <p className="eyebrow">
            {lead.kind === "free_audit" ? "Free audit signup" : "Manual review request"}
          </p>
          <h1 className="mt-2 text-h2">{lead.name || lead.email}</h1>
        </div>

        <div className="mt-8">
          <LeadDetailView lead={lead} />
        </div>
      </div>
    </main>
  );
}
