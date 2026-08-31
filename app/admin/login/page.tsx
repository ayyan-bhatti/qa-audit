"use client";

import { useState } from "react";
import { Lock, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        const next =
          new URLSearchParams(window.location.search).get("next") || "/admin";
        window.location.href = next.startsWith("/admin") ? next : "/admin";
      } else {
        setError(data?.error ?? "Login failed.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.35]" />
      <div className="relative mb-8">
        <SiteHeader />
      </div>
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-sm rounded-2xl border border-border bg-surface-1 p-8 shadow-elev-2"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand-ink ring-1 ring-inset ring-brand/20">
          <Lock className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="mt-5 text-h3">Admin access</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Enter the admin password to view review requests.
        </p>

        <label htmlFor="admin-password" className="mt-6 block text-sm font-medium text-fg-secondary">
          Password
        </label>
        <Input
          id="admin-password"
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5"
          autoComplete="current-password"
        />

        {error && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-score-poor-ink">
            <AlertCircle className="h-4 w-4" aria-hidden />
            {error}
          </p>
        )}

        <Button type="submit" variant="brand" className="mt-6 w-full" disabled={busy}>
          {busy ? "Checking…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
