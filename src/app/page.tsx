import { SiteHeader } from "@/components/header/SiteHeader";
import { Hero } from "@/components/hero/Hero";
import { Coverage } from "@/components/sections/Coverage";
import { ReceiptToProtection } from "@/components/sections/ReceiptToProtection";
import { EvidenceLimits } from "@/components/sections/EvidenceLimits";
import { FinalCta } from "@/components/sections/FinalCta";
import { SiteFooter } from "@/components/sections/SiteFooter";

// Five parts, in the order a first-time visitor needs them: try it, see what it keeps track of,
// see what it produces, know where the data comes from, then start.
export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Coverage />
        <ReceiptToProtection />
        <EvidenceLimits />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
