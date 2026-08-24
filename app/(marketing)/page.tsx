import { HeroSection } from "@/components/landing/HeroSection";
import { AuditSection } from "@/components/landing/AuditSection";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Features } from "@/components/landing/Features";
import { PricingTeaser } from "@/components/landing/PricingTeaser";
import { SiteFooter } from "@/components/landing/SiteFooter";

export default function LandingPage() {
  return (
    <main>
      <HeroSection />
      <AuditSection />
      <HowItWorks />
      <Features />
      <PricingTeaser />
      <SiteFooter />
    </main>
  );
}
