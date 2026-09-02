import { ExternalLink, LinkIcon, TriangleAlert } from "lucide-react";

import type { AuditRecord, Strategy } from "@/lib/audit/types";
import { ScorePanel } from "@/components/report/ScorePanel";
import { FindingsList } from "@/components/report/FindingsList";
import { SecurityBreakdown } from "@/components/report/SecurityBreakdown";
import { SiteInfoCard } from "@/components/report/SiteInfoCard";
import { ReportActions } from "@/components/report/ReportActions";
import { SiteHeader } from "@/components/layout/SiteHeader";

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function ReportView({
  record,
  initialStrategy = "mobile",
}: {
  record: AuditRecord;
  initialStrategy?: Strategy;
}) {
  const lighthouseDown = record.sources.pagespeed === "unavailable";
  // Fall back to completedAt for records written before lastCheckedAt existed.
  const checkedAt = record.lastCheckedAt ?? record.completedAt;

  return (
    <main className="relative min-h-dvh bg-background pb-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-radial-fade" />

      <div className="relative mx-auto max-w-5xl px-6 pt-8">
        <SiteHeader />

        {/* Header */}
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="sr-only">Audit report for {record.host}</h1>
            <a
              href={record.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="group inline-flex items-center gap-2 font-mono text-xl font-semibold tracking-tight text-fg transition-colors hover:text-brand-ink"
            >
              {record.host}
              <ExternalLink
                className="h-4 w-4 text-fg-muted transition-colors group-hover:text-brand-ink"
                aria-hidden
              />
            </a>
            <p className="mt-1 text-sm text-fg-muted">
              Last checked {formatDate(checkedAt)}
            </p>
          </div>
          <ReportActions url={record.url} />
        </div>

        {lighthouseDown && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-score-ok/30 bg-score-ok/10 p-4 text-sm text-fg-secondary">
            <TriangleAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-score-ok-ink"
              aria-hidden
            />
            <span>
              Lighthouse (performance, accessibility, and SEO) couldn&apos;t run
              for this URL, so the overall score is withheld rather than guessed.
              The site may be blocking automated browsers, or the page may have
              taken too long to load. Use <strong>Re-scan</strong> to try again.
            </span>
          </div>
        )}

        {/* Scores */}
        <div className="mt-8">
          <ScorePanel record={record} initialStrategy={initialStrategy} />
        </div>

        {/* Body */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
          <section aria-labelledby="findings-heading">
            <h2 id="findings-heading" className="text-h2 text-fg">
              What to fix
            </h2>
            <p className="mt-2 text-fg-muted">
              Sorted by impact — the highest-leverage fixes come first.
            </p>
            <div className="mt-6">
              {record.findings.length > 0 ? (
                <FindingsList findings={record.findings} />
              ) : (
                <p className="rounded-xl border border-border bg-surface-1 p-6 text-sm text-fg-muted">
                  No findings to report — either the site is in great shape, or
                  we couldn&apos;t gather enough data this run.
                </p>
              )}
            </div>
          </section>

          <aside className="space-y-6">
            <SecurityBreakdown security={record.security} />
            <SiteInfoCard siteInfo={record.siteInfo} />

            {record.screenshot && (
              <div className="overflow-hidden rounded-2xl border border-border bg-surface-1 p-4 shadow-elev-1">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-fg-muted">
                  Rendered preview
                </h3>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={record.screenshot}
                  alt={`Rendered screenshot of ${record.host}`}
                  className="mx-auto max-h-96 w-auto rounded-lg border border-hairline"
                />
              </div>
            )}

            {record.links.broken.length > 0 && (
              <div className="rounded-2xl border border-border bg-surface-1 p-6 shadow-elev-1">
                <h3 className="text-h3 text-fg">Broken links</h3>
                <p className="mt-1 text-sm text-fg-muted">
                  {record.links.broken.length} of {record.links.checked} checked
                </p>
                <ul className="mt-4 space-y-2">
                  {record.links.broken.map((l) => (
                    <li key={l.url} className="text-sm">
                      <span className="font-mono text-xs font-bold text-score-poor-ink">
                        {l.status}
                      </span>{" "}
                      <span className="break-words text-fg-muted">{l.url}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-2xl border border-border bg-surface-1 p-5 text-xs text-fg-muted">
              <p className="flex items-center gap-1.5 font-semibold text-fg-secondary">
                <LinkIcon className="h-3.5 w-3.5" aria-hidden />
                Data sources
              </p>
              <ul className="mt-2 space-y-1">
                <li>Lighthouse (local): {record.sources.pagespeed}</li>
                <li>Security headers: {record.sources.security}</li>
                <li>Broken links: {record.sources.links}</li>
                {record.sources.siteInfo && (
                  <li>Site details: {record.sources.siteInfo}</li>
                )}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
