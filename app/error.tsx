"use client";

import { useEffect } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="pointer-events-none absolute inset-0 bg-radial-fade" />
      <div className="relative">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-score-poor/10 text-score-poor-ink ring-1 ring-inset ring-score-poor/20">
          <TriangleAlert className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-6 text-h2">Something broke on our end</h1>
        <p className="mx-auto mt-3 max-w-md text-fg-muted">
          That&apos;s on us, not you. Try again — if it keeps happening, the audit
          engine may be having a moment.
        </p>
        <Button variant="brand" className="mt-8" onClick={reset}>
          <RotateCw className="h-4 w-4" aria-hidden />
          Try again
        </Button>
      </div>
    </main>
  );
}
