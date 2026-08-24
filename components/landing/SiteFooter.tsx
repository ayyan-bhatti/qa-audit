import Link from "next/link";

const LINK_GROUPS = [
  {
    heading: "Product",
    links: [
      { label: "The audit", href: "#product" },
      { label: "How it works", href: "#how" },
      { label: "Pricing", href: "#pricing" },
      { label: "Run a free audit", href: "#audit" },
    ],
  },
  {
    heading: "Docs",
    links: [
      { label: "How scoring works", href: "/docs" },
      { label: "How security is scored", href: "/docs#security" },
      { label: "Privacy", href: "/docs#privacy" },
    ],
  },
  {
    heading: "Contact",
    links: [
      { label: "Request a manual review", href: "#pricing" },
      { label: "Email the maker", href: "mailto:ayyanjpf@gmail.com" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer id="docs" className="border-t border-border bg-surface-1">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-strong shadow-brand" aria-hidden />
              <span className="font-mono text-sm font-bold tracking-tight">
                SiteAuditor
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-fg-muted">
              A credit score for your website. Performance, accessibility, SEO,
              and security — graded in seconds, no account required.
            </p>
          </div>

          {LINK_GROUPS.map((group) => (
            <nav key={group.heading} aria-label={group.heading}>
              <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-fg-muted">
                {group.heading}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-fg-secondary transition-colors hover:text-fg"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-hairline pt-6 text-xs text-fg-muted sm:flex-row">
          <p>© {new Date().getFullYear()} SiteAuditor · Portfolio project</p>
          <p className="font-mono">Next.js · Lighthouse · Supabase</p>
        </div>
      </div>
    </footer>
  );
}
