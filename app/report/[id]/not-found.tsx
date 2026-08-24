import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ReportNotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="pointer-events-none absolute inset-0 bg-radial-fade" />
      <div className="relative">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-fg-muted ring-1 ring-inset ring-white/5">
          <FileQuestion className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-6 text-h2">This report doesn&apos;t exist</h1>
        <p className="mx-auto mt-3 max-w-md text-fg-muted">
          The link may be mistyped, or the report has expired. Reports are kept
          by short id — run a fresh audit to get a new one.
        </p>
        <Button asChild variant="brand" className="mt-8">
          <Link href="/#audit">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Run a new audit
          </Link>
        </Button>
      </div>
    </main>
  );
}
