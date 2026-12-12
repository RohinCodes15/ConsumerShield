"use client";

import { motion, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useSyncExternalStore } from "react";
import { TrustChip } from "@/components/dashboard/TrustChip";

// The pinned stage is 1000px wide, so it needs a viewport whose padded container is at least that.
const WIDE = "(min-width: 1100px) and (min-height: 820px)";
const subscribe = (notify: () => void) => { const mq = window.matchMedia(WIDE); mq.addEventListener("change", notify); return () => mq.removeEventListener("change", notify); };
const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);

const LINES: readonly (readonly [string, string])[] = [["SPACE HEATER 1500W", "59.99"], ["AA BATTERIES 8PK", "9.49"], ["SUBTOTAL", "69.48"], ["TAX", "4.86"], ["TOTAL", "74.34"]];

/** Moves the pointer's position into CSS variables. No state, no animation loop. */
const trackPointer = (e: React.PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--gx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--gy", `${e.clientY - r.top}px`);
};

function Receipt() {
  return (
    <figure aria-label="Illustrative receipt with made-up data" onPointerMove={trackPointer}
      className="paper receipt-edge glare relative h-[440px] w-[300px] rounded-sm px-6 pb-10 pt-7 font-mono text-[12px] leading-[18px] text-ink/85 shadow-[0_18px_40px_-18px_rgb(12_10_8/0.35)]">
      <p className="text-center text-[13px] tracking-wide">SAMPLE HARDWARE CO.</p>
      <p className="text-center text-muted">12 Example Street</p>
      <p aria-hidden="true" className="my-3 border-t border-dashed border-ink/30" />
      {LINES.map(([name, price], i) => (
        <p key={name} className={`flex justify-between ${i === 2 ? "mt-3 border-t border-dashed border-ink/30 pt-3" : ""} ${i === 4 ? "text-ink" : ""}`}>
          <span>{name}</span><span className="tabular">{price}</span>
        </p>
      ))}
      <p aria-hidden="true" className="my-3 border-t border-dashed border-ink/30" />
      <p className="text-center">RETURNS WITHIN 30 DAYS<br />WITH RECEIPT</p>
      <p aria-hidden="true" className="mt-4 h-8 bg-[repeating-linear-gradient(90deg,#0c0a08_0_2px,transparent_2px_4px,#0c0a08_4px_5px,transparent_5px_8px)] opacity-70" />
    </figure>
  );
}

interface PanelProps { readonly title: string; readonly chip: React.ReactNode; readonly headline: string; readonly note: string; readonly source: string; readonly style?: { opacity: MotionValue<number>; y: MotionValue<number> } }

function Panel({ title, chip, headline, note, source, style }: PanelProps) {
  return (
    <motion.article aria-label={title} style={style} className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <p className="flex items-center gap-2"><span className="text-sm text-muted">{title}</span>{chip}</p>
      <p className="mt-2 text-[22px] leading-7 tracking-[-0.01em]">{headline}</p>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <p className="mt-3 border-t border-dashed border-line-strong pt-2 text-xs text-muted">{source}</p>
    </motion.article>
  );
}

const possibleChip = <span className="inline-block rounded-full bg-warn-soft px-2 py-0.5 text-xs text-warn">Possible match</span>;

/** A made-up receipt that, as you scroll, resolves into the three kinds of evidence the real scanner produces. */
export function ReceiptToProtection() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const wide = useWide();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const settled = useMotionValue(1);
  const p = wide && !reduce ? scrollYProgress : settled;

  const receiptX = useTransform(p, [0, 0.3], [0, -300]);
  const receiptScale = useTransform(p, [0, 0.3], [1.06, 1]);
  const useReveal = (a: number, b: number) => ({ opacity: useTransform(p, [a, b], [0, 1]), y: useTransform(p, [a, b], [28, 0]) });
  const panels = [useReveal(0.3, 0.45), useReveal(0.5, 0.65), useReveal(0.7, 0.85)];
  const draw = [useTransform(p, [0.3, 0.45], [0, 1]), useTransform(p, [0.5, 0.65], [0, 1]), useTransform(p, [0.7, 0.85], [0, 1])];
  const animated = wide;
  const tall = wide && !reduce;

  return (
    <section id="how" ref={ref} aria-labelledby="journey-heading" className={`relative scroll-mt-16 ${tall ? "h-[180vh]" : ""}`}>
      <div className={`container-page ${tall ? "sticky top-0 flex h-screen flex-col justify-center" : "py-20"}`}>
        <div className="mb-8 max-w-2xl">
          <h2 id="journey-heading" className="text-[30px] leading-9 tracking-[-0.015em] sm:text-h2-md sm:leading-[42px]">From a receipt to what you can do about it</h2>
          <p className="mt-3 text-muted">Illustrative example. The receipt and every result here are made up.</p>
        </div>

        <div className={animated ? "relative mx-auto h-[560px] w-full max-w-[1000px]" : "mx-auto flex max-w-[460px] flex-col items-center gap-6"}>
          <motion.div className={animated ? "absolute left-[350px] top-[60px]" : ""} style={animated ? { x: receiptX, scale: receiptScale } : undefined}>
            <Receipt />
          </motion.div>

          {animated && (
            <svg aria-hidden="true" viewBox="0 0 1000 560" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
              {[["M352 160 C 400 160, 400 95, 440 95", 0], ["M352 240 C 400 240, 400 275, 440 275", 1], ["M352 320 C 400 320, 400 455, 440 455", 2]].map(([d, i]) => (
                <motion.path key={d as string} d={d as string} strokeWidth="2" strokeLinecap="round" className="stroke-lime-deep" style={{ pathLength: draw[i as number] }} />
              ))}
            </svg>
          )}

          <div className={animated ? "absolute left-[440px] top-0 flex h-[560px] w-[560px] flex-col justify-between" : "w-full space-y-4"}>
            <Panel title="Return window" chip={<TrustChip trust="estimated" />} headline="30 days from purchase" style={animated ? panels[0] : undefined}
              note="Worked out from the line printed on the receipt. The store's own policy is not checked in this example." source="Source in the real scanner: the receipt line, then the store's policy page" />
            <Panel title="Warranty" chip={<TrustChip trust="unknown" />} headline="None verified" style={animated ? panels[1] : undefined}
              note="No manufacturer term is on file for this item. Check the box or the maker's site." source="Source in the real scanner: the manufacturer's warranty page, when one is on file" />
            <Panel title="Recall check" chip={possibleChip} headline="One possible match to read" style={animated ? panels[2] : undefined}
              note="A possible match is not confirmed. Compare the model and serial on the official notice before acting." source="Source in the real scanner: U.S. Consumer Product Safety Commission" />
          </div>
        </div>
      </div>
    </section>
  );
}
