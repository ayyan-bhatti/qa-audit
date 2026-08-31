"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ScanSearch,
  AlertCircle,
  ShieldCheck,
  Gauge,
  Search,
  Accessibility,
  Smartphone,
  Monitor,
  Layers,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Reveal } from "@/components/ui/motion";
import { LiveAuditPanel } from "@/components/audit/LiveAuditPanel";
import { useAuditRun } from "@/lib/audit/use-audit-run";

function looksLikeUrl(raw: string): boolean {
  const t = raw.trim();
  if (!t) return false;
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    return new URL(withProto).hostname.includes(".");
  } catch {
    return false;
  }
}

function looksLikeEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

const CHECKLIST = [
  { icon: Gauge, label: "Performance" },
  { icon: Accessibility, label: "Accessibility" },
  { icon: Search, label: "SEO" },
  { icon: ShieldCheck, label: "Security" },
];

type Device = "mobile" | "desktop" | "both";

const DEVICE_OPTIONS: { id: Device; label: string; icon: typeof Smartphone }[] = [
  { id: "mobile", label: "Mobile", icon: Smartphone },
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "both", label: "Both", icon: Layers },
];

export function AuditSection() {
  const router = useRouter();
  const { status, steps, error, partial, elapsedMs, typicalMs, run, reset } =
    useAuditRun();
  const [value, setValue] = useState("");
  const [email, setEmail] = useState("");
  const [device, setDevice] = useState<Device>("mobile");
  const [localError, setLocalError] = useState<string | null>(null);

  const busy = status === "running";

  const start = async (force: boolean) => {
    if (busy) return;
    if (!looksLikeUrl(value)) {
      setLocalError("Enter a valid website URL, e.g. example.com");
      return;
    }
    if (!looksLikeEmail(email)) {
      setLocalError("Enter your email to get the free audit");
      return;
    }
    setLocalError(null);
    // Remember the URL + email so the manual-review form can prefill them.
    try {
      window.localStorage.setItem("siteauditor:lastUrl", value.trim());
      window.localStorage.setItem("siteauditor:lastEmail", email.trim());
    } catch {
      /* ignore */
    }
    const outcome = await run(value.trim(), { force, email: email.trim(), device });
    if (outcome) {
      try {
        window.localStorage.setItem("siteauditor:lastAuditId", outcome.id);
      } catch {
        /* ignore */
      }
      // "Desktop" opens straight to the desktop tab (data for both was fetched
      // up front); "both" still opens on mobile — the toggle just has desktop
      // ready instantly instead of loading on click.
      const query = device === "desktop" ? "?view=desktop" : "";
      router.push(`/report/${outcome.id}${query}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await start(false);
  };

  const shownError = localError ?? (status === "error" ? error : null);

  return (
    <section
      id="audit"
      className="relative border-t border-border bg-background py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-radial-fade" />

      <div className="relative z-10 mx-auto max-w-3xl px-6">
        <Reveal className="flex flex-col items-center text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-fg-muted">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-brand-strong opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-strong" />
            </span>
            Free · No account, ever
          </div>

          <h2 className="text-h2 text-balance">
            Paste a website URL to audit it free
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lead text-fg-muted text-pretty">
            A scored report card for performance, accessibility, SEO, and
            security — in about a minute. Built for checking AI-generated sites.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-8 flex w-full max-w-xl flex-col gap-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="text"
                inputMode="url"
                autoComplete="url"
                placeholder="yourwebsite.com"
                value={value}
                disabled={busy}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (localError) setLocalError(null);
                  if (status === "error") reset();
                }}
                aria-label="Website URL to audit"
                aria-invalid={!!shownError}
                className="h-12 flex-1 text-base"
              />
              <Input
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={email}
                disabled={busy}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                  if (status === "error") reset();
                }}
                aria-label="Your email"
                aria-invalid={!!shownError}
                className="h-12 flex-1 text-base"
              />
            </div>

            <div
              role="radiogroup"
              aria-label="Device to audit"
              className="flex items-center justify-center gap-2"
            >
              {DEVICE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = device === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={busy}
                    onClick={() => setDevice(opt.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60",
                      active
                        ? "border-brand/40 bg-brand/10 text-brand-ink"
                        : "border-border bg-surface-1 text-fg-muted hover:text-fg"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <Button
              type="submit"
              variant="brand"
              size="lg"
              className="w-full"
              disabled={busy}
            >
              <ScanSearch className="h-4 w-4" aria-hidden />
              {busy ? "Auditing…" : "Run Free Audit"}
            </Button>
            <p className="text-xs text-fg-muted">
              Just so we know who&apos;s testing what — no spam, ever.
            </p>
          </form>

          {/* Failure is stated plainly with a way forward — never a fake score. */}
          <div className="mt-4 min-h-5 text-sm" aria-live="polite">
            {shownError && (
              <div className="mx-auto flex max-w-xl flex-col items-center gap-3">
                <p className="inline-flex items-start gap-1.5 text-left text-score-poor-ink">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{shownError}</span>
                </p>
                {status === "error" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => start(true)}
                  >
                    <ScanSearch className="h-4 w-4" aria-hidden />
                    Try again
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* While running, the live module panel replaces the static teaser. */}
          {busy ? (
            <div className="mt-6 w-full">
              <LiveAuditPanel
                steps={steps}
                partial={partial}
                elapsedMs={elapsedMs}
                typicalMs={typicalMs}
              />
            </div>
          ) : (
            <ul className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              {CHECKLIST.map((c) => {
                const Icon = c.icon;
                return (
                  <li
                    key={c.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 py-1.5 text-xs font-medium text-fg-secondary"
                  >
                    <Icon className="h-3.5 w-3.5 text-brand-ink" aria-hidden />
                    {c.label}
                  </li>
                );
              })}
            </ul>
          )}
        </Reveal>
      </div>
    </section>
  );
}
