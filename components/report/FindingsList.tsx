"use client";

import { useState } from "react";
import { ChevronDown, Wrench } from "lucide-react";

import { cn } from "@/lib/utils";
import { SEVERITY_META, GROUP_META, CATEGORY_LABEL } from "@/lib/report/severity";
import type { Finding, FindingGroup } from "@/lib/audit/types";

const GROUP_ORDER: FindingGroup[] = ["fix-first", "worth-doing", "passing"];

export function FindingsList({ findings }: { findings: Finding[] }) {
  const byGroup = (g: FindingGroup) => findings.filter((f) => f.group === g);

  return (
    <div className="space-y-8">
      {GROUP_ORDER.map((group) => {
        const items = byGroup(group);
        if (items.length === 0) return null;
        return group === "passing" ? (
          <PassingGroup key={group} items={items} />
        ) : (
          <OpenGroup key={group} group={group} items={items} />
        );
      })}
    </div>
  );
}

function GroupHeader({ group, count }: { group: FindingGroup; count: number }) {
  const meta = GROUP_META[group];
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div>
        <h3 className="text-h3">{meta.title}</h3>
        <p className="mt-1 text-sm text-fg-muted">{meta.blurb}</p>
      </div>
      <span className="shrink-0 font-mono text-sm text-fg-muted">{count}</span>
    </div>
  );
}

function OpenGroup({ group, items }: { group: FindingGroup; items: Finding[] }) {
  return (
    <section>
      <GroupHeader group={group} count={items.length} />
      <ul className="mt-4 space-y-3">
        {items.map((f) => (
          <FindingCard key={f.id} finding={f} />
        ))}
      </ul>
    </section>
  );
}

function PassingGroup({ items }: { items: Finding[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface-1 px-5 py-4 text-left transition-colors hover:border-strong"
      >
        <div>
          <h3 className="text-h3">
            {GROUP_META.passing.title}{" "}
            <span className="font-mono text-sm font-normal text-fg-muted">
              ({items.length})
            </span>
          </h3>
          <p className="mt-1 text-sm text-fg-muted">{GROUP_META.passing.blurb}</p>
        </div>
        <ChevronDown
          className={cn(
            "h-5 w-5 shrink-0 text-fg-muted transition-transform",
            open && "rotate-180"
          )}
          aria-hidden
        />
      </button>
      {open && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {items.map((f) => (
            <li
              key={f.id}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-1 px-4 py-3 text-sm"
            >
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-strong"
                aria-hidden
              />
              <span className="text-fg-secondary">{f.title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FindingCard({ finding }: { finding: Finding }) {
  const sev = SEVERITY_META[finding.severity];
  return (
    <li className="rounded-xl border border-border bg-surface-1 p-5 shadow-elev-1">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
            sev.badge
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", sev.dot)} aria-hidden />
          {sev.label}
        </span>
        <span className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-fg-muted">
          {CATEGORY_LABEL[finding.category]}
        </span>
      </div>

      <h4 className="mt-3 font-semibold text-fg">{finding.title}</h4>
      {finding.description && (
        <p className="mt-1.5 text-sm leading-relaxed text-fg-secondary">
          {finding.description}
        </p>
      )}
      {finding.detail && (
        <p className="mt-2 break-words rounded-lg border border-hairline bg-surface-0 px-3 py-2 font-mono text-xs text-fg-muted">
          {finding.detail}
        </p>
      )}
      {finding.howToFix && (
        <p className="mt-3 flex items-start gap-2 text-sm text-fg-secondary">
          <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-ink" aria-hidden />
          <span>{finding.howToFix}</span>
        </p>
      )}
    </li>
  );
}
