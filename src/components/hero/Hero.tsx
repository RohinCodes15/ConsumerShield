"use client";

import { Fragment } from "react";
import { Button } from "@/components/ui/Button";
import { ScanDemo } from "@/components/scan/ScanDemo";
import { usePurchases } from "@/lib/store";

const HEADLINE = "Turn a receipt into dates and notices you can act on.";

export function Hero() {
  const { purchases, ready } = usePurchases();

  return (
    <section id="hero" aria-labelledby="hero-heading" className="bg-dots-fade relative pb-28">
      <div className="container-page pt-12 sm:pt-20">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          Purchases watched on this device
          <span className="tabular rounded bg-canvas px-1.5 py-0.5 text-[13px] text-ink" aria-live="polite">{ready ? purchases.length : 0}</span>
        </p>
        <h1 id="hero-heading" aria-label={HEADLINE} className="mt-6 max-w-[14ch] text-[40px] leading-[42px] tracking-[-0.03em] sm:max-w-none sm:text-[46px] sm:leading-[48px] lg:text-display lg:leading-[70px]">
          {HEADLINE.split(" ").map((word, i) => (
            <Fragment key={i}>
              <span aria-hidden="true" className="inline-block animate-word-in" style={{ animationDelay: `${0.09 * i}s` }}>{word}</span>{" "}
            </Fragment>
          ))}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted sm:text-xl">
          ConsumerShield reads the receipt, checks official recall lists and the store and maker policies we cover, and shows every date with its source. You review each detail first.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="#scan" variant="primary" size="lg">Scan a receipt</Button>
          <Button href="/app" variant="ghost" size="lg">Open the demo dashboard</Button>
        </div>
        <div id="scan" className="mt-10 scroll-mt-24"><ScanDemo /></div>
      </div>
    </section>
  );
}
