import { SectionHeading } from "@/components/ui/typography";
import { Reveal } from "@/components/ui/motion";
import { PricingCards } from "@/components/lead/PricingCards";

export function PricingTeaser() {
  return (
    <section
      id="pricing"
      className="relative border-t border-border bg-noise py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-5xl px-6">
        <Reveal>
          <SectionHeading
            eyebrow="Pricing"
            title="Start free. Pay only for a human."
            lead="The automated audit is free, forever. When you want a person to catch what tools can't, that's the only thing worth paying for."
          />
        </Reveal>

        <div className="mt-16">
          <PricingCards />
        </div>
      </div>
    </section>
  );
}
