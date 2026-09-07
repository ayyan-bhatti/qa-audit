"use client";

import { useEffect, useRef, useState } from "react";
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
  MailCheck,
  Loader2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Reveal } from "@/components/ui/motion";
import { LiveAuditPanel } from "@/components/audit/LiveAuditPanel";
import { useAuditRun } from "@/lib/audit/use-audit-run";

/**
 * Six single-digit boxes rather than one text field — auto-advances as you
 * type, supports pasting the full code in one go, and auto-submits the
 * instant the 6th digit lands so there's no separate "now click verify"
 * step for the common case.
 */
function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete: (v: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  // Autofocus on mount, and again whenever the code is cleared out from
  // under us (a fresh send, or a wrong-code retry) so typing can resume
  // immediately without an extra click.
  useEffect(() => {
    if (value === "") boxes.current[0]?.focus();
  }, [value]);

  const setDigit = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = value.split("");
    next[i] = digit;
    const joined = next.join("").slice(0, 6);
    onChange(joined);
    if (digit && i < 5) boxes.current[i + 1]?.focus();
    if (joined.length === 6 && /^\d{6}$/.test(joined)) onComplete(joined);
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !value[i] && i > 0) {
      boxes.current[i - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    e.preventDefault();
    onChange(digits);
    boxes.current[Math.min(digits.length, 5)]?.focus();
    if (digits.length === 6) onComplete(digits);
  };

  return (
    <div className="flex justify-center gap-2" onPaste={handlePaste}>
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          disabled={disabled}
          value={value[i] ?? ""}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          aria-label={`Verification code digit ${i + 1} of 6`}
          aria-invalid={invalid}
          className={cn(
            "h-14 w-11 rounded-xl border bg-surface-2 text-center text-xl font-semibold text-fg transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60",
            invalid ? "border-score-poor-ink/50" : "border-border focus:border-brand/50"
          )}
        />
      ))}
    </div>
  );
}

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

type FormPhase = "form" | "code";

export function AuditSection() {
  const router = useRouter();
  const { status, steps, error, partial, elapsedMs, typicalMs, run, reset } =
    useAuditRun();
  const [value, setValue] = useState("");
  const [email, setEmail] = useState("");
  const [device, setDevice] = useState<Device>("mobile");
  const [localError, setLocalError] = useState<string | null>(null);

  // Free audits require a code-verified email — `phase` tracks whether the
  // form or the "enter your code" step is showing. `pendingForce` remembers
  // whether the run that triggered verification was a re-scan.
  const [phase, setPhase] = useState<FormPhase>("form");
  const [code, setCode] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const pendingForce = useRef(false);

  const busy = status === "running";

  const runVerified = async (force: boolean) => {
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

  const requestCode = async (force: boolean) => {
    if (busy || sendingCode) return;
    if (!looksLikeUrl(value)) {
      setLocalError("Enter a valid website URL, e.g. example.com");
      return;
    }
    if (!looksLikeEmail(email)) {
      setLocalError("Enter your email to get the free audit");
      return;
    }
    setLocalError(null);
    setSendingCode(true);
    pendingForce.current = force;
    try {
      const res = await fetch("/api/audit/verify/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setLocalError(data?.message ?? "Couldn't send a verification code. Please try again.");
        setSendingCode(false);
        // A "cooldown" reply means a code was already sent moments ago (e.g.
        // an earlier click, or this one) and is presumably still waiting to
        // be entered — without this, the error shows but there's no code
        // input anywhere on screen to actually use it.
        if (data?.error === "cooldown") {
          setCode("");
          setPhase("code");
        }
        return;
      }
      setCode("");
      setPhase("code");
      setSendingCode(false);
    } catch {
      setLocalError("Network error — check your connection and try again.");
      setSendingCode(false);
    }
  };

  const runConfirm = async (codeValue: string) => {
    if (verifying || busy) return;
    if (!/^\d{6}$/.test(codeValue)) {
      setLocalError("Enter the 6-digit code from your email");
      return;
    }
    setLocalError(null);
    setVerifying(true);
    try {
      const res = await fetch("/api/audit/verify/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: codeValue }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setLocalError(data?.message ?? "That code didn't work. Please try again.");
        setVerifying(false);
        setCode("");
        return;
      }
      setVerifying(false);
      setPhase("form");
      await runVerified(pendingForce.current);
    } catch {
      setLocalError("Network error — check your connection and try again.");
      setVerifying(false);
    }
  };

  const confirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    await runConfirm(code.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestCode(false);
  };

  const backToForm = () => {
    setPhase("form");
    setCode("");
    setLocalError(null);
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

          {phase === "form" ? (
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
                  disabled={busy || sendingCode}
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
                  disabled={busy || sendingCode}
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
                      disabled={busy || sendingCode}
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
                disabled={busy || sendingCode}
              >
                {sendingCode ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <ScanSearch className="h-4 w-4" aria-hidden />
                )}
                {sendingCode ? "Sending code…" : busy ? "Auditing…" : "Run Free Audit"}
              </Button>
              <p className="text-xs text-fg-muted">
                We&apos;ll email you a quick code to confirm it&apos;s really you —
                one free audit per email.
              </p>
            </form>
          ) : (
            <form
              onSubmit={confirmCode}
              className="mx-auto mt-8 flex w-full max-w-sm flex-col gap-3"
            >
              <div className="mx-auto mb-1 inline-flex items-center gap-2 text-sm text-fg-muted">
                <MailCheck className="h-4 w-4 text-brand-ink" aria-hidden />
                Enter the code we sent to <strong className="text-fg">{email}</strong>
              </div>
              <OtpInput
                value={code}
                onChange={(v) => {
                  setCode(v);
                  if (localError) setLocalError(null);
                }}
                onComplete={runConfirm}
                disabled={verifying}
                invalid={!!shownError}
              />
              <Button
                type="submit"
                variant="brand"
                size="lg"
                className="w-full"
                disabled={verifying}
              >
                {verifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <ScanSearch className="h-4 w-4" aria-hidden />
                )}
                {verifying ? "Verifying…" : "Verify & Run Audit"}
              </Button>
              <div className="flex items-center justify-center gap-4 text-xs text-fg-muted">
                <button
                  type="button"
                  className="underline-offset-2 hover:underline"
                  onClick={backToForm}
                >
                  Change email
                </button>
                <button
                  type="button"
                  className="underline-offset-2 hover:underline disabled:opacity-60"
                  disabled={sendingCode}
                  onClick={() => requestCode(pendingForce.current)}
                >
                  {sendingCode ? "Sending…" : "Resend code"}
                </button>
              </div>
            </form>
          )}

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
                    onClick={() => runVerified(true)}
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
