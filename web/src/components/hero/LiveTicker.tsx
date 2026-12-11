"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { TICKER } from "@/lib/content";
import { useTickerValues } from "@/hooks/useTickerValues";

const fmt = new Intl.NumberFormat("en-US");

function Items({ values }: { values: number[] }) {
  return (
    <ul className="flex shrink-0 items-center">
      {TICKER.map((t, i) => (
        <li key={t.label} className="flex items-center gap-2 border-l border-line px-5 text-xs text-muted first:border-l-0">
          {t.label}:
          <span className="tabular rounded bg-canvas px-1.5 py-0.5 text-ink">{fmt.format(values[i])}</span>
        </li>
      ))}
    </ul>
  );
}

/** Fixed bottom activity bar, shown only while the hero is on screen. */
export function LiveTicker() {
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const values = useTickerValues(TICKER, 1400, !reduce);

  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <div role="region" aria-label="Demo activity"
      className={`fixed inset-x-0 bottom-0 z-40 hidden xl:block border-t border-line bg-white transition-transform duration-500 ease-ramp ${visible ? "translate-y-0" : "translate-y-full"}`}>
      <div className="container-page flex h-10 items-center overflow-hidden">
      <p className="flex shrink-0 items-center gap-2 border-r border-line bg-white pr-4 text-xs">
        <span className="size-1.5 rounded-full bg-shield shadow-[0_0_0_2px_#e8ecff] motion-safe:animate-pulse-dot" aria-hidden="true" />
        Example numbers, not real usage:
      </p>
      <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_48px,#000_calc(100%-48px),transparent)]">
        <div className={`flex w-max ${reduce ? "" : "animate-marquee"}`}>
          <Items values={values} />
          <div aria-hidden="true" className="flex"><Items values={values} /></div>
        </div>
      </div>
      </div>
    </div>
  );
}
