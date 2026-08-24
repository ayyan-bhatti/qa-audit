import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";

import { listLeads } from "@/lib/store/lead-store";
import { getAuditStats } from "@/lib/store/audit-store";
import { Button } from "@/components/ui/button";
import { LeadsTable } from "@/components/admin/LeadsTable";
import { LogoutButton } from "@/components/admin/LogoutButton";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default async function AdminPage() {
  const [leads, stats] = await Promise.all([listLeads(), getAuditStats(WEEK)]);
  const newThisWeek = leads.filter(
    (l) => Date.now() - new Date(l.createdAt).getTime() < WEEK
  ).length;

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Admin</p>
            <h1 className="mt-2 text-h2">Manual review requests</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="/api/admin/leads/export">
                <Download className="h-4 w-4" aria-hidden />
                Export CSV
              </a>
            </Button>
            <LogoutButton />
          </div>
        </div>

        {/* Counts strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="New leads · this week" value={newThisWeek} />
          <Stat label="Audits run · this week" value={stats.count} />
          <Stat label="Total leads" value={leads.length} />
        </div>

        {stats.topDomains.length > 0 && (
          <div className="mt-4 rounded-2xl border border-border bg-surface-1 p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-fg-muted">
              Most-audited domains · this week
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {stats.topDomains.map((d) => (
                <li
                  key={d.host}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1 text-sm"
                >
                  <span className="font-mono text-fg-secondary">{d.host}</span>
                  <span className="text-xs font-semibold text-brand-ink">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-10">
          <LeadsTable initialLeads={leads} />
        </div>

        <p className="mt-8 text-center text-xs text-fg-muted">
          <Link href="/" className="hover:text-fg">
            ← Back to site
          </Link>
        </p>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-5 shadow-elev-1">
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">
        {label}
      </p>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
