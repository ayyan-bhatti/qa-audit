import Link from "next/link";

/**
 * Shared brand header for every page that isn't the animated 3D homepage
 * hero (docs, report, admin login). Gives those plain pages the same
 * identity mark as the homepage nav instead of a bare "back" text link, so
 * the site reads as one product rather than a landing page bolted onto a
 * set of unrelated utility screens.
 */
export function SiteHeader() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-strong/15 ring-1 ring-inset ring-brand-strong/30 transition-colors group-hover:bg-brand-strong/25">
        <span className="h-2 w-2 rounded-full bg-brand-strong shadow-[0_0_8px_var(--brand)]" />
      </span>
      <span className="text-sm font-bold tracking-tight text-fg transition-colors group-hover:text-brand-ink">
        SiteAuditor
      </span>
    </Link>
  );
}
