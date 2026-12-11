import { SiteHeader } from "@/components/header/SiteHeader";
import { Hero } from "@/components/hero/Hero";
import { LiveTicker } from "@/components/hero/LiveTicker";
import { StatsStrip } from "@/components/sections/StatsStrip";
import { Platform } from "@/components/sections/Platform";
import { Recommend } from "@/components/sections/Recommend";
import { SystemsDiagram } from "@/components/sections/SystemsDiagram";
import { Testimonial } from "@/components/sections/Testimonial";
import { CtaBand } from "@/components/sections/CtaBand";
import { Scale } from "@/components/sections/Scale";
import { FinalCta } from "@/components/sections/FinalCta";
import { SiteFooter } from "@/components/sections/SiteFooter";

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <span id="top" />
        <Hero />
        <StatsStrip />
        <Platform />
        <Recommend />
        <SystemsDiagram />
        <Testimonial />
        <CtaBand />
        <Scale />
        <span id="pricing" />
        <FinalCta />
      </main>
      <SiteFooter />
      <LiveTicker />
    </>
  );
}
