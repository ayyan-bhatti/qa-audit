import { staggerDelay } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/typography";
import { Reveal } from "@/components/ui/motion";

const STEPS = [
  {
    title: "Paste your URL",
    description:
      "Drop in any address — your own site, a client's, or that AI-generated landing page you just shipped.",
  },
  {
    title: "We measure, for real",
    description:
      "We scan your security headers and crawl for broken links, then run a full Lighthouse pass in a real headless browser.",
  },
  {
    title: "Get your report card",
    description:
      "One 0–100 score, four category grades, and a prioritized, plain-English list of exactly what to fix first.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how"
      className="relative border-t border-border bg-noise py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-5xl px-6">
        <Reveal>
          <SectionHeading
            eyebrow="How it works"
            title="From URL to report card in three steps"
          />
        </Reveal>

        <div className="relative mt-16">
          {/* Progress spine — connects the three nodes on desktop. */}
          <div
            aria-hidden
            className="absolute inset-x-[16.666%] top-6 hidden h-px md:block"
            style={{
              background:
                "linear-gradient(90deg, transparent, hsl(var(--border-strong)) 15%, hsl(var(--border-strong)) 85%, transparent)",
            }}
          />

          <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <Reveal
                  delay={staggerDelay(i)}
                  className="relative flex flex-col items-center text-center"
                >
                  <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-strong bg-surface-2 shadow-elev-1 ring-1 ring-inset ring-white/5">
                    <span className="font-mono text-sm font-semibold text-brand-ink">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-6 text-h3">{step.title}</h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-fg-muted">
                    {step.description}
                  </p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
