"use client";

import { useReducedMotion } from "motion/react";
import { useTickerValues } from "@/hooks/useTickerValues";
import { EmailForm } from "@/components/ui/EmailForm";
import { HeroDemo } from "./HeroDemo";

const SHARE_DEF = [{ start: 1_037_249_200, step: [900, 2600] as const }];

export function Hero() {
  const reduce = useReducedMotion();
  const [raw] = useTickerValues(SHARE_DEF, 700, !reduce);
  const share = (raw / 1e9).toFixed(7);

  return (
    <section id="hero" aria-labelledby="hero-heading" className="bg-dots-fade relative pb-28">
      <div className="container-page pt-12 sm:pt-20">
        <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-muted">
          Corporate payments reviewed by Meridian
          <span className="tabular rounded bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink">{share}%</span>
        </p>
        <h1 id="hero-heading" className="mt-6 max-w-[14ch] text-[40px] leading-[42px] tracking-[-0.03em] sm:max-w-none sm:text-[46px] sm:leading-[48px] lg:text-display">
          Less busywork. More business.
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted sm:text-xl">
          Cards, bills, approvals and reporting — handled in the blink of an AI.
        </p>
        <EmailForm className="mt-8" />
        <div className="mt-10"><HeroDemo /></div>
      </div>
    </section>
  );
}
