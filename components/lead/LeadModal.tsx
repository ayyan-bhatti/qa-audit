"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Mail, AlertCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { leadSchema } from "@/lib/lead/schema";

const OWNER_EMAIL = "ayyanjpf@gmail.com";

type FormState = "form" | "submitting" | "success" | "fallback";

interface Fields {
  name: string;
  email: string;
  phone: string;
  website: string;
  message: string;
}

const EMPTY: Fields = { name: "", email: "", phone: "", website: "", message: "" };

const TEST_TYPES = [
  { id: "conversion", label: "Conversion & CRO" },
  { id: "accessibility", label: "Accessibility deep-dive" },
  { id: "seo", label: "SEO deep-dive" },
  { id: "copy", label: "Copy & messaging" },
  { id: "mobile", label: "Mobile UX" },
] as const;

function buildMailto(f: Fields): string {
  const subject = encodeURIComponent("Test my site manually");
  const body = encodeURIComponent(
    `Site URL: ${f.website}\nWhat to look at: ${f.message}\nName: ${f.name}`
  );
  return `mailto:${OWNER_EMAIL}?cc=${OWNER_EMAIL}&subject=${subject}&body=${body}`;
}

export function LeadModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [state, setState] = useState<FormState>("form");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testTypes, setTestTypes] = useState<string[]>([]);

  // Prefill the site + email + link the audit record from the visitor's last run.
  useEffect(() => {
    if (!open) return;
    setState("form");
    setErrors({});
    setTestTypes([]);
    try {
      const lastUrl = window.localStorage.getItem("siteauditor:lastUrl") ?? "";
      const lastEmail = window.localStorage.getItem("siteauditor:lastEmail") ?? "";
      setFields((f) => ({
        ...f,
        website: f.website || lastUrl,
        email: f.email || lastEmail,
      }));
    } catch {
      /* ignore */
    }
  }, [open]);

  const toggleTestType = (id: string) => {
    setTestTypes((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const auditId =
      (typeof window !== "undefined" &&
        window.localStorage.getItem("siteauditor:lastAuditId")) ||
      "";
    const typeLabels = TEST_TYPES.filter((t) => testTypes.includes(t.id)).map(
      (t) => t.label
    );
    const message = typeLabels.length
      ? `Testing types: ${typeLabels.join(", ")}${
          fields.message ? `\n\n${fields.message}` : ""
        }`
      : fields.message;
    const parsed = leadSchema.safeParse({ ...fields, message, auditId });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors(
        Object.fromEntries(
          Object.entries(fieldErrors).map(([k, v]) => [k, v?.[0] ?? ""])
        )
      );
      return;
    }

    setState("submitting");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (res.ok) {
        setState("success");
      } else {
        setState("fallback");
      }
    } catch {
      setState("fallback");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={state === "success" ? "Request received" : "Request a manual review"}
      description={
        state === "success"
          ? undefined
          : "A person reviews your site by hand and emails you a written report within 48 hours."
      }
    >
      {state === "success" ? (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand-ink">
            <CheckCircle2 className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-4 text-fg-secondary">
            Thanks — it landed. You&apos;ll get a written review at{" "}
            <span className="font-medium text-fg">{fields.email}</span> within{" "}
            <strong className="text-fg">48 hours</strong>. If anything&apos;s
            unclear, I&apos;ll reply directly.
          </p>
          <Button variant="brand" className="mt-6 w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : state === "fallback" ? (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-score-ok/10 text-score-ok-ink">
            <AlertCircle className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-4 text-fg-secondary">
            Something went wrong saving your request — but let&apos;s not lose it.
            Email it directly and I&apos;ll get straight back to you.
          </p>
          <Button asChild variant="brand" className="mt-6 w-full">
            <a href={buildMailto(fields)}>
              <Mail className="h-4 w-4" aria-hidden />
              Email your request
            </a>
          </Button>
          <button
            type="button"
            onClick={() => setState("form")}
            className="mt-3 text-sm text-fg-muted underline-offset-4 hover:underline"
          >
            Back to the form
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field label="Name" htmlFor="lead-name" error={errors.name}>
            <Input
              id="lead-name"
              data-autofocus
              value={fields.name}
              onChange={set("name")}
              aria-invalid={!!errors.name}
              autoComplete="name"
            />
          </Field>
          <Field label="Email" htmlFor="lead-email" error={errors.email}>
            <Input
              id="lead-email"
              type="email"
              value={fields.email}
              onChange={set("email")}
              aria-invalid={!!errors.email}
              autoComplete="email"
            />
          </Field>
          <Field label="Phone" htmlFor="lead-phone" optional error={errors.phone}>
            <Input
              id="lead-phone"
              type="tel"
              placeholder="+1 555 123 4567"
              value={fields.phone}
              onChange={set("phone")}
              autoComplete="tel"
            />
          </Field>
          <Field label="Website" htmlFor="lead-website" optional error={errors.website}>
            <Input
              id="lead-website"
              type="text"
              inputMode="url"
              placeholder="yourwebsite.com"
              value={fields.website}
              onChange={set("website")}
            />
          </Field>
          <div>
            <label className="mb-1.5 flex items-center justify-between text-sm font-medium text-fg-secondary">
              <span>What do you want tested?</span>
              <span className="text-xs font-normal text-fg-muted">Optional</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {TEST_TYPES.map((t) => {
                const active = testTypes.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTestType(t.id)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-brand/40 bg-brand/10 text-brand-ink"
                        : "border-border bg-surface-1 text-fg-muted hover:text-fg"
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="Anything else?"
            htmlFor="lead-message"
            optional
            error={errors.message}
          >
            <textarea
              id="lead-message"
              rows={3}
              value={fields.message}
              onChange={set("message")}
              className="flex w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm ring-offset-background transition-colors placeholder:text-fg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="A specific page, a deadline, anything we should know…"
            />
          </Field>

          <Button
            type="submit"
            variant="brand"
            className="w-full"
            disabled={state === "submitting"}
          >
            {state === "submitting" ? "Sending…" : "Send request — $199"}
          </Button>

          <p className="text-center text-xs text-fg-muted">
            Prefer email?{" "}
            <a
              href={buildMailto(fields)}
              className="text-brand-ink underline-offset-4 hover:underline"
            >
              Email me directly
            </a>
          </p>
        </form>
      )}
    </Modal>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 flex items-center justify-between text-sm font-medium text-fg-secondary"
      >
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-fg-muted">Optional</span>}
      </label>
      {children}
      {error && (
        <p className={cn("mt-1 text-xs text-score-poor-ink")}>{error}</p>
      )}
    </div>
  );
}
