"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";
import { LEAD_STATUSES, type LeadRecord, type LeadStatus } from "@/lib/lead/schema";

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: "border-brand/40 bg-brand/10 text-brand-ink",
  contacted: "border-score-ok/40 bg-score-ok/10 text-score-ok-ink",
  "in progress": "border-border bg-surface-2 text-fg-secondary",
  delivered: "border-border bg-surface-2 text-fg-muted",
};

function fmt(iso: string): string {
  return new Date(iso).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

export function LeadDetailView({ lead }: { lead: LeadRecord }) {
  const [status, setStatus] = useState(lead.status);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saved, setSaved] = useState(true);

  const patch = async (body: { status?: LeadStatus; notes?: string }) => {
    setSaved(false);
    try {
      await fetch(`/api/admin/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } finally {
      setSaved(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={status}
          onChange={(e) => {
            const next = e.target.value as LeadStatus;
            setStatus(next);
            patch({ status: next });
          }}
          className={cn(
            "rounded-full border px-3 py-1.5 text-sm font-medium capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            STATUS_STYLE[status]
          )}
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s} className="bg-surface-2 text-fg">
              {s}
            </option>
          ))}
        </select>
        <p className="text-xs text-fg-muted">{saved ? "Saved" : "Saving…"}</p>
      </div>

      <div className="grid gap-6 rounded-2xl border border-border bg-surface-1 p-6 sm:grid-cols-2">
        <Field label="Name" value={lead.name || "—"} />
        <Field
          label="Email"
          value={
            <a
              href={`mailto:${lead.email}`}
              className="text-brand-ink underline-offset-4 hover:underline"
            >
              {lead.email}
            </a>
          }
        />
        <Field label="Phone" value={lead.phone || "—"} />
        <Field
          label="Site"
          value={
            lead.siteUrl ? (
              <a
                href={/^https?:\/\//.test(lead.siteUrl) ? lead.siteUrl : `https://${lead.siteUrl}`}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 text-brand-ink underline-offset-4 hover:underline"
              >
                {lead.siteUrl}
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </a>
            ) : (
              "—"
            )
          }
        />
        <Field label="Submitted" value={fmt(lead.createdAt)} />
        <Field label="Last updated" value={fmt(lead.updatedAt)} />
        {lead.auditId && (
          <Field
            label="Automated audit"
            value={
              <a
                href={`/report/${lead.auditId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand-ink underline-offset-4 hover:underline"
              >
                View the report they ran
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </a>
            }
          />
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface-1 p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-fg-muted">
          What they want reviewed
        </p>
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-fg">
          {lead.message || "Nothing written — just the basics."}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-surface-1 p-6">
        <label
          htmlFor="lead-notes"
          className="text-xs font-semibold uppercase tracking-widest text-fg-muted"
        >
          Internal notes
        </label>
        <textarea
          id="lead-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== (lead.notes ?? "")) patch({ notes });
          }}
          rows={5}
          placeholder="Not visible to the requester — anything worth remembering…"
          className="mt-3 w-full rounded-xl border border-border bg-background p-3 text-sm text-fg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-widest text-fg-muted">
        {label}
      </p>
      <div className="mt-1.5 break-words text-sm text-fg">{value}</div>
    </div>
  );
}
