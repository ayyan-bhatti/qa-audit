"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ScanSearch, UserRoundCheck } from "lucide-react";

import { cn, staggerDelay } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";
import { SpotlightCard } from "@/components/lead/SpotlightCard";
import { LeadModal } from "@/components/lead/LeadModal";

const FREE = {
  name: "Free",
  price: "$0",
  cadence: "forever",
  icon: ScanSearch,
  features: [
    "Full 4-category report card",
    "Real Lighthouse + security scan",
    "Prioritized, plain-English fix list",
    "Shareable report link",
  ],
};

const MANUAL = {
  name: "Manual review",
  price: "$199",
  cadence: "one-time",
  icon: UserRoundCheck,
  features: [
    "Everything in Free, reviewed by a person",
    "Hand-checked UX, copy & conversion issues automated tools miss",
    "Pick which tests matter most — conversion, accessibility, SEO, copy, mobile",
    "Written report emailed back within 48 hours",
    "Direct follow-up questions answered",
  ],
};

export function PricingCards() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
        {/* Free */}
        <Reveal delay={staggerDelay(0)}>
          <SpotlightCard className="h-full rounded-2xl">
            <div className="flex h-full flex-col rounded-2xl border border-border bg-surface-1 p-8 shadow-elev-1 transition-all duration-300 ease-expo hover:-translate-y-1 hover:border-strong hover:shadow-elev-2">
              <PlanHead plan={FREE} />
              <FeatureList features={FREE.features} />
              <Button asChild variant="outline" className="mt-8 w-full">
                <Link href="#audit">Run a free audit</Link>
              </Button>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* Manual review (featured) */}
        <Reveal delay={staggerDelay(1)}>
          <SpotlightCard className="h-full rounded-2xl">
            <div className="border-gradient flex h-full flex-col rounded-2xl border border-transparent bg-surface-1 p-8 shadow-elev-1 transition-all duration-300 ease-expo hover:-translate-y-1 hover:shadow-elev-2">
              <span className="absolute -top-3 left-8 rounded-full border border-brand/30 bg-surface-3 px-3 py-1 font-mono text-[0.7rem] font-semibold uppercase tracking-widest text-brand-ink">
                Most value
              </span>
              <PlanHead plan={MANUAL} />
              <FeatureList features={MANUAL.features} />
              <Button
                variant="brand"
                className="mt-8 w-full"
                onClick={() => setModalOpen(true)}
              >
                Request a manual review
              </Button>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>

      <LeadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}

function PlanHead({
  plan,
}: {
  plan: { name: string; price: string; cadence: string; icon: React.ComponentType<{ className?: string }> };
}) {
  const Icon = plan.icon;
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand-ink ring-1 ring-inset ring-brand/20">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h3 className="text-h3">{plan.name}</h3>
      </div>
      <div className="mt-5 flex items-baseline gap-1.5">
        <span className="text-4xl font-extrabold tracking-tight">{plan.price}</span>
        <span className="text-sm text-fg-muted">{plan.cadence}</span>
      </div>
    </>
  );
}

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className="mt-6 flex-1 space-y-3">
      {features.map((feature, i) => (
        <li key={feature} className={cn("flex items-start gap-2.5 text-sm")}>
          <Reveal delay={0.15 + staggerDelay(i, 0.06)} y={6}>
            <span className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" aria-hidden />
              <span className="text-fg-secondary">{feature}</span>
            </span>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
