"use client";

import dynamic from "next/dynamic";

import type { NavItem } from "@/components/hero/RobotHero";

// The hero renders a WebGL <Canvas>, so load it client-only to skip SSR entirely.
const RobotHero = dynamic(
  () => import("@/components/hero/RobotHero").then((m) => m.RobotHero),
  {
    ssr: false,
    loading: () => <HeroSkeleton />,
  }
);

const NAV_ITEMS: NavItem[] = [
  { label: "Product", href: "#product" },
  { label: "How it Works", href: "#how" },
  { label: "Pricing", href: "#pricing" },
  { label: "Docs", href: "/docs" },
];

export function HeroSection() {
  const scrollToAudit = () => {
    document
      .getElementById("audit")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <RobotHero
      backgroundText="SITEAUDITOR"
      navItemsLeft={NAV_ITEMS}
      ctaText="Run Free Audit"
      onCtaClick={scrollToAudit}
    />
  );
}

/** Matches the hero's light gradient so there's no flash before the 3D mounts. */
function HeroSkeleton() {
  return (
    <section
      className="relative h-dvh min-h-[600px] w-full overflow-hidden"
      style={{
        background:
          "linear-gradient(to bottom, #cecbcb 0%, #cecbcb 55%, #9a9a9a 65%, #bebebe 100%)",
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-40 w-40 animate-pulse rounded-full bg-white/40" />
      </div>
    </section>
  );
}
