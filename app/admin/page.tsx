import type { Metadata } from "next";
import Link from "next/link";
import { Download, ExternalLink } from "lucide-react";

import { listLeads } from "@/lib/store/lead-store";
import { getAuditStats } from "@/lib/store/audit-store";
import { getVisitCount } from "@/lib/store/visit-store";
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
  const [allLeads, stats, visits] = await Promise.all([
    listLeads(),
    getAuditStats(WEEK),
    getVisitCount(WEEK),
  ]);
  const reviewLeads = allLeads.filter((l) => l.kind !== "free_audit");
  const signups = allLeads.filter((l) => l.kind === "free_audit");
  const newThisWeek = reviewLeads.filter(
    (l) => Date.now() - new Date(l.createdAt).getTime() < WEEK
  ).length;

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Admin</p>
            <h1 className="mt-2 text-h2">Dashboard</h1>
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
        <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Visits · this week" value={visits} />
          <Stat label="Free audits · this week" value={stats.count} />
          <Stat label="Free-audit signups" value={signups.length} />
          <Stat label="New $199 requests · this week" value={newThisWeek} />
          <Stat label="Total $199 requests" value={reviewLeads.length} />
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
          <h2 className="text-h3">Manual review requests · $199</h2>
          <p className="mt-1 text-sm text-fg-muted">
            Paid requests from the pricing form.
          </p>
          <div className="mt-4">
            <LeadsTable initialLeads={reviewLeads} />
          </div>
        </div>

        <div className="mt-12">
          <h2 className="text-h3">Free audit signups</h2>
          <p className="mt-1 text-sm text-fg-muted">
            Email + site from everyone who ran the free tool.
          </p>
          <div className="mt-4">
            <SignupsTable signups={signups} />
          </div>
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

function SignupsTable({
  signups,
}: {
  signups: Awaited<ReturnType<typeof listLeads>>;
}) {
  if (signups.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-1 p-8 text-center text-sm text-fg-muted">
        No free-audit signups yet.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full min-w-[600px] table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-[9rem]" />
          <col className="w-[16rem]" />
          <col />
          <col className="w-[6rem]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border bg-surface-1 text-left text-xs uppercase tracking-wide text-fg-muted">
            <th className="p-3 font-medium">Date</th>
            <th className="p-3 font-medium">Email</th>
            <th className="p-3 font-medium">Site</th>
            <th className="p-3 font-medium">Report</th>
          </tr>
        </thead>
        <tbody>
          {signups.map((s) => (
            <tr key={s.id} className="border-b border-hairline align-top">
              <td className="whitespace-nowrap p-3 font-mono text-xs text-fg-muted">
                {new Date(s.createdAt).toISOString().slice(0, 16).replace("T", " ")}
              </td>
              <td className="truncate p-3 text-fg-secondary">
                <a
                  href={`mailto:${s.email}`}
                  className="truncate text-brand-ink underline-offset-4 hover:underline"
                >
                  {s.email}
                </a>
              </td>
              <td className="truncate break-words p-3 text-fg-secondary">
                {s.siteUrl ?? "—"}
              </td>
              <td className="p-3">
                {s.auditId ? (
                  <a
                    href={`/report/${s.auditId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-brand-ink underline-offset-4 hover:underline"
                  >
                    View <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
