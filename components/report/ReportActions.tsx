"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuditRun } from "@/lib/audit/use-audit-run";

export function ReportActions({ url }: { url: string }) {
  const router = useRouter();
  const { status, elapsedMs, run } = useAuditRun();
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — no-op */
    }
  };

  /**
   * Re-scan forces a fresh Lighthouse run, bypassing the cache. Without
   * `force` this would just hand back the very record the user is already
   * looking at, which is exactly what the button exists to escape.
   */
  const rescan = async () => {
    const outcome = await run(url, { force: true });
    if (outcome) {
      router.push(`/report/${outcome.id}`);
      router.refresh();
    }
  };

  const running = status === "running";
  const seconds = Math.floor(elapsedMs / 1000);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={copyLink}>
        {copied ? (
          <Check className="h-4 w-4 text-score-great-ink" aria-hidden />
        ) : (
          <Copy className="h-4 w-4" aria-hidden />
        )}
        {copied ? "Copied" : "Copy report link"}
      </Button>
      <Button variant="secondary" size="sm" onClick={rescan} disabled={running}>
        <RotateCw
          className={running ? "h-4 w-4 animate-spin" : "h-4 w-4"}
          aria-hidden
        />
        {running
          ? seconds > 0
            ? `Re-scanning… ${seconds}s`
            : "Re-scanning…"
          : "Re-scan"}
      </Button>
    </div>
  );
}
