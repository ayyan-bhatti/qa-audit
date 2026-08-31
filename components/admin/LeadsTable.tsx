"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { LEAD_STATUSES, type LeadRecord, type LeadStatus } from "@/lib/lead/schema";

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: "border-brand/40 bg-brand/10 text-brand-ink",
  contacted: "border-score-ok/40 bg-score-ok/10 text-score-ok-ink",
  "in progress": "border-border bg-surface-2 text-fg-secondary",
  delivered: "border-border bg-surface-2 text-fg-muted",
};

function fmt(iso: string): string {
  // Deterministic (UTC) to avoid server/client hydration drift.
  return new Date(iso).toISOString().slice(0, 16).replace("T", " ");
}

export function LeadsTable({ initialLeads }: { initialLeads: LeadRecord[] }) {
  const [leads, setLeads] = useState(initialLeads);
  const [filter, setFilter] = useState<"all" | LeadStatus>("all");

  const visible = useMemo(
    () => (filter === "all" ? leads : leads.filter((l) => l.status === filter)),
    [leads, filter]
  );

  const patch = async (id: string, body: { status?: LeadStatus; notes?: string }) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...body } : l)));
    try {
      await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      /* optimistic — a reload reflects server truth */
    }
  };

  const filters: Array<"all" | LeadStatus> = ["all", ...LEAD_STATUSES];

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors",
              filter === s
                ? "border-brand/40 bg-brand/10 text-brand-ink"
                : "border-border bg-surface-1 text-fg-muted hover:text-fg"
            )}
          >
            {s} {s === "all" ? `(${leads.length})` : ""}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-1 p-8 text-center text-sm text-fg-muted">
          No leads {filter === "all" ? "yet" : `with status “${filter}”`}. Requests
          from the pricing form land here.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          {/* table-fixed is load-bearing: a <td>'s max-w-* is silently ignored
              under the default auto layout, letting one long unbroken URL or
              message expand its column into the next one. Fixed layout makes
              the colgroup widths below actually authoritative. */}
          <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
            <colgroup>
              <col className="w-[9rem]" />
              <col className="w-[9rem]" />
              <col className="w-[12rem]" />
              <col className="w-[10rem]" />
              <col className="w-[14rem]" />
              <col className="w-[10rem]" />
              <col className="w-[8rem]" />
            </colgroup>
            <thead>
              <tr className="border-b border-border bg-surface-1 text-left text-xs uppercase tracking-wide text-fg-muted">
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Name</th>
                <th className="p-3 font-medium">Contact</th>
                <th className="p-3 font-medium">Site</th>
                <th className="p-3 font-medium">Wants reviewed</th>
                <th className="p-3 font-medium">Notes</th>
                <th className="p-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((l) => (
                <tr key={l.id} className="border-b border-hairline align-top">
                  <td className="whitespace-nowrap p-3 font-mono text-xs text-fg-muted">
                    {fmt(l.createdAt)}
                  </td>
                  <td className="truncate p-3 font-medium text-fg">
                    <Link
                      href={`/admin/leads/${l.id}`}
                      className="inline-flex items-center gap-1 hover:text-brand-ink hover:underline"
                    >
                      {l.name || l.email}
                    </Link>
                  </td>
                  <td className="truncate p-3 text-fg-secondary">
                    <a
                      href={`mailto:${l.email}`}
                      className="truncate text-brand-ink underline-offset-4 hover:underline"
                    >
                      {l.email}
                    </a>
                    {l.phone && (
                      <div className="truncate text-xs text-fg-muted">{l.phone}</div>
                    )}
                  </td>
                  <td className="truncate p-3 text-fg-secondary">
                    {l.siteUrl ? (
                      <a
                        href={/^https?:\/\//.test(l.siteUrl) ? l.siteUrl : `https://${l.siteUrl}`}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="inline-flex items-center gap-1 truncate text-fg-secondary hover:text-fg"
                      >
                        <span className="truncate">{l.siteUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 text-fg-secondary">
                    <p className="line-clamp-2 break-words">{l.message || "—"}</p>
                    <Link
                      href={`/admin/leads/${l.id}`}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-brand-ink underline-offset-4 hover:underline"
                    >
                      View full request
                      <ArrowUpRight className="h-3 w-3" aria-hidden />
                    </Link>
                  </td>
                  <td className="p-3">
                    <textarea
                      defaultValue={l.notes ?? ""}
                      onBlur={(e) => {
                        if (e.target.value !== (l.notes ?? "")) {
                          patch(l.id, { notes: e.target.value });
                        }
                      }}
                      rows={2}
                      placeholder="Add a note…"
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs text-fg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </td>
                  <td className="p-3">
                    <select
                      value={l.status}
                      onChange={(e) => patch(l.id, { status: e.target.value as LeadStatus })}
                      className={cn(
                        "w-full rounded-full border px-2.5 py-1 text-xs font-medium capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        STATUS_STYLE[l.status]
                      )}
                    >
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-surface-2 text-fg">
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
