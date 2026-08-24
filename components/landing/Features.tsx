import { Gauge, Accessibility, Search, ShieldCheck } from "lucide-react";

import { staggerDelay } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/typography";
import { Reveal } from "@/components/ui/motion";

const FEATURES = [
  {
    icon: Gauge,
    title: "Performance",
    weight: "30%",
    description:
      "Real Lighthouse metrics from a genuine browser run — LCP, CLS, TBT, and FCP — so you know exactly what's slowing the page down.",
  },
  {
    icon: Accessibility,
    title: "Accessibility",
    weight: "30%",
    description:
      "Lighthouse's accessibility pass flags contrast, missing labels, and structure issues, ranked by how much they hurt real users.",
  },
  {
    icon: Search,
    title: "SEO",
    weight: "20%",
    description:
      "Meta tags, crawlability, and mobile-friendliness — the fundamentals search engines actually reward, checked in one pass.",
  },
  {
    icon: ShieldCheck,
    title: "Security",
    weight: "20%",
    description:
      "Our own response-header scan (CSP, HSTS, X-Frame-Options and more) plus a same-domain broken-link sweep.",
  },
];

export function Features() {
  return (
    <section
      id="product"
      className="relative border-t border-border bg-background py-24 sm:py-32"
    >
      <div className="mx-auto max-w-5xl px-6">
        <Reveal>
          <SectionHeading
            eyebrow="The audit"
            title="Four scores. One honest grade."
            lead="Every audit blends four weighted categories into a single overall score — the credit score for your website."
          />
        </Reveal>

        <div className="mt-16 grid gap-5 sm:grid-cols-2">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={staggerDelay(i)}>
                <article className="group h-full rounded-2xl border border-border bg-surface-1 p-7 shadow-elev-1 transition-all duration-300 ease-expo hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-elev-2">
                  <div className="flex items-start justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand-ink ring-1 ring-inset ring-brand/20 transition-colors duration-300 group-hover:bg-brand/15">
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>
                    <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 font-mono text-xs font-semibold text-fg-muted">
                      {feature.weight} of score
                    </span>
                  </div>
                  <h3 className="mt-6 text-h3">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                    {feature.description}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
