import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="pointer-events-none absolute inset-0 bg-radial-fade" />
      <div className="relative">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-fg-muted ring-1 ring-inset ring-white/5">
          <Compass className="h-6 w-6" aria-hidden />
        </span>
        <p className="mt-6 font-mono text-sm text-fg-muted">404</p>
        <h1 className="mt-2 text-h2">This page wandered off</h1>
        <p className="mx-auto mt-3 max-w-md text-fg-muted">
          The link is broken or the page never existed. Let&apos;s get you back to
          auditing.
        </p>
        <Button asChild variant="brand" className="mt-8">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to home
          </Link>
        </Button>
      </div>
    </main>
  );
}
