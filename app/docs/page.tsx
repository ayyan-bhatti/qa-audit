import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/SiteHeader";

export const metadata: Metadata = {
  title: "How scoring works",
  description:
    "How SiteAuditor grades performance, accessibility, SEO, and security — including the exact security-header rubric and how the overall score is calculated.",
};

const WEIGHTS = [
  { label: "Performance", weight: "30%", source: "Lighthouse (run locally)" },
  { label: "Accessibility", weight: "30%", source: "Lighthouse (run locally)" },
  { label: "SEO", weight: "20%", source: "Lighthouse (run locally)" },
  { label: "Security", weight: "20%", source: "Our own response-header scan" },
];

const SECURITY_RUBRIC = [
  { check: "Strict-Transport-Security (HSTS)", points: 20, detail: "Present with max-age ≥ 6 months" },
  { check: "Content-Security-Policy", points: 25, detail: "Present and enforcing (not report-only)" },
  { check: "X-Content-Type-Options", points: 10, detail: "Set to nosniff" },
  { check: "Clickjacking protection", points: 15, detail: "X-Frame-Options or CSP frame-ancestors" },
  { check: "Referrer-Policy", points: 10, detail: "Present" },
  { check: "Permissions-Policy", points: 10, detail: "Present" },
  { check: "HTTPS enforced", points: 10, detail: "Served over HTTPS and HTTP redirects to it" },
];

export default function DocsPage() {
  return (
    <main className="relative min-h-dvh bg-background pb-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-radial-fade" />
      <div className="relative mx-auto max-w-3xl px-6 pt-10">
        <SiteHeader />

        <p className="eyebrow mt-8">Docs</p>
        <h1 className="mt-3 text-h1">How scoring works</h1>
        <p className="mt-4 text-lead text-fg-muted">
          Every score comes from a real measurement — no guesses, no vanity
          numbers. Here&apos;s exactly what we check and how the grades are built.
        </p>

        {/* Overall */}
        <Section id="overall" title="The overall score">
          <p>
            Your overall score is a weighted average of four categories, graded
            0–100. Mobile is the headline (that&apos;s how most people arrive);
            you can toggle desktop on any report. If a source can&apos;t run, its
            category is marked <em>unavailable</em> and the remaining weights are
            renormalized so the overall still reflects what we could measure.
          </p>
          <table className="mt-5 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-fg-muted">
                <th className="py-2 font-medium">Category</th>
                <th className="py-2 font-medium">Weight</th>
                <th className="py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {WEIGHTS.map((w) => (
                <tr key={w.label} className="border-b border-hairline">
                  <td className="py-2.5 font-medium text-fg">{w.label}</td>
                  <td className="py-2.5 font-mono text-brand-ink">{w.weight}</td>
                  <td className="py-2.5 text-fg-secondary">{w.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section id="performance" title="Performance">
          <p>
            Measured by running Google Lighthouse against a real headless Chrome on our
            own server — no third-party API, no quota. We
            surface the Core Web Vitals that matter: Largest Contentful Paint
            (LCP), Cumulative Layout Shift (CLS), Total Blocking Time (TBT), and
            First Contentful Paint (FCP), plus every failing Lighthouse audit as a
            prioritized fix.
          </p>
        </Section>

        <Section id="accessibility" title="Accessibility">
          <p>
            Lighthouse&apos;s accessibility pass checks the rendered page against
            common WCAG issues — colour contrast, missing form labels, image alt
            text, heading structure, and ARIA usage — and each failure becomes a
            finding ranked by impact.
          </p>
        </Section>

        <Section id="seo" title="SEO">
          <p>
            The fundamentals search engines reward: a meaningful title and meta
            description, crawlability, mobile-friendliness, valid structured data,
            and legible link text — again via Lighthouse.
          </p>
        </Section>

        <Section id="security" title="Security">
          <p>
            This one is ours. We fetch your site server-side and inspect its
            response headers, scoring out of 100:
          </p>
          <table className="mt-5 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-fg-muted">
                <th className="py-2 font-medium">Check</th>
                <th className="py-2 font-medium">Points</th>
                <th className="py-2 font-medium">Passes when</th>
              </tr>
            </thead>
            <tbody>
              {SECURITY_RUBRIC.map((r) => (
                <tr key={r.check} className="border-b border-hairline">
                  <td className="py-2.5 font-medium text-fg">{r.check}</td>
                  <td className="py-2.5 font-mono text-brand-ink">{r.points}</td>
                  <td className="py-2.5 text-fg-secondary">{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4">
            We also flag <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">Server</code>{" "}
            and{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">X-Powered-By</code>{" "}
            version disclosure as informational — no points lost, but worth
            removing.
          </p>
        </Section>

        <Section id="links" title="Broken links">
          <p>
            We parse the page, follow up to 30 same-site links one level deep, and
            check each with a HEAD request (falling back to GET). Anything
            returning a 4xx or 5xx is reported so dead links don&apos;t quietly
            cost you visitors.
          </p>
        </Section>

        <Section id="site-details" title="Site details">
          <p>
            Below the score, every report also includes free extra detail that
            doesn&apos;t factor into the 0–100 number: your meta title and
            description as search engines see them, whether a social preview
            image is set, robots.txt and sitemap reachability, your SSL
            certificate&apos;s issuer and expiry date, and a best-effort guess
            at the CMS/framework/analytics tools in use. It&apos;s purely
            informational — useful context, not a graded category.
          </p>
        </Section>

        <Section id="privacy" title="Privacy">
          <p>
            Audits are anonymous — there are no accounts and no tracking. We store
            only what the product needs: the URLs that get audited (so report
            links stay shareable) and the details you submit if you request a
            manual review. Nothing else.
          </p>
        </Section>
      </div>
    </main>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-24">
      <h2 className="text-h2">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-fg-secondary [&_em]:text-fg [&_strong]:text-fg">
        {children}
      </div>
    </section>
  );
}
