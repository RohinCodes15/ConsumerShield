"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const STAGE_MS = [2600, 2400, 2400, 3200];
const FINAL_STAGE = 3;
const EASE = [0.16, 1, 0.3, 1] as const;

function Pop({ children, className, delay = 0 }: { children: ReactNode; className: string; delay?: number }) {
  return (
    <motion.div className={className}
      initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.55, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

const Line = ({ w }: { w: string }) => <span className="block h-1.5 rounded-full bg-line" style={{ width: w }} />;

function CaptureCard() {
  return (
    <Pop className="absolute left-1/2 top-1/2 w-[min(325px,80%)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-white p-5 shadow-sm">
      <p className="text-[11px] uppercase tracking-wide">Capture invoice</p>
      <div className="mt-3 flex h-[190px] flex-col items-center justify-center rounded-md border border-dashed border-line-strong bg-canvas text-xs text-muted">
        <span className="mb-2 block size-7 rounded-full border border-line-strong" />
        Drop your invoice
      </div>
      <div className="absolute -right-24 bottom-6 flex flex-col gap-2" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <motion.span key={n} className="w-fit rounded-full bg-[#5b7fd6] px-3 py-1 text-[11px] text-white"
            initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.25 + n * 0.2, duration: 0.5, ease: EASE }}>
            invoice_00{n}.pdf
          </motion.span>
        ))}
      </div>
    </Pop>
  );
}

function ParsedInvoice() {
  const rows: [string, string, string][] = [["Studio licence", "$225.00", "$11,250.00"], ["Design services", "$1,000.00", "$50,000.00"], ["Support", "$5,000.00", "$5,000.00"]];
  return (
    <Pop className="absolute left-1/2 top-[14%] w-[min(290px,78%)] -translate-x-1/2 rounded-md border border-line bg-white p-5 text-[10px] shadow-sm">
      <p className="text-sm">Fernwood Studio</p>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2 text-muted">
        <span>Bill to: Acme Holdings</span><span>INV-1384 · due 04/30</span>
      </div>
      <div className="mt-4 space-y-2 border-t border-line pt-3">
        {rows.map(([d, r, a]) => (
          <div key={d} className="grid grid-cols-[1fr_auto_auto] gap-3"><span>{d}</span><span className="text-muted">{r}</span><span>{a}</span></div>
        ))}
      </div>
    </Pop>
  );
}

function MatchedCard() {
  return (
    <Pop delay={0.1} className="absolute left-[8%] top-[10%] hidden w-[290px] rounded-md border border-ink/70 bg-white p-3 shadow-sm md:block">
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide"><i className="size-1.5 rounded-full bg-[#22c55e]" />Matched</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {["PO #1384", "INV #1384"].map((t) => (
          <div key={t} className="space-y-2 rounded border border-line p-2 text-[10px] text-muted"><span>{t}</span><Line w="80%" /><Line w="60%" /><Line w="90%" /></div>
        ))}
      </div>
    </Pop>
  );
}

function FlaggedCard() {
  return (
    <Pop delay={0.25} className="absolute right-[8%] top-[22%] hidden w-[210px] rounded-md border border-ink/70 bg-white p-3 text-[10px] shadow-sm md:block">
      <p className="flex items-center gap-1.5 uppercase tracking-wide"><i className="size-1.5 rounded-full bg-[#ef4444]" />Flagged for review</p>
      <dl className="mt-2 space-y-1.5 text-muted">
        <div className="flex justify-between"><dt>Invoice date</dt><dd>04/03/26</dd></div>
        <div className="flex justify-between text-[#b91c1c]"><dt>Invoice #</dt><dd>CI-1384</dd></div>
        <div className="flex justify-between"><dt>Due date</dt><dd>04/31/26</dd></div>
      </dl>
    </Pop>
  );
}

function AutoCodeCard() {
  return (
    <Pop delay={0.15} className="absolute bottom-[8%] right-[18%] hidden w-[250px] rounded-md border border-ink/70 bg-white p-3 text-[10px] shadow-sm md:block">
      <p className="uppercase tracking-wide">Auto-coding</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-muted"><span className="rounded border border-line p-2">Memo<br />Software licence</span><span className="rounded border border-line p-2">Amount<br />$11,250.00</span></div>
    </Pop>
  );
}

/** Looping invoice-processing choreography. Settles on the final frame under reduced motion. */
export function HeroDemo() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setTimeout(() => setStage((s) => (s + 1) % STAGE_MS.length), STAGE_MS[stage]);
    return () => clearTimeout(id);
  }, [stage, reduce]);

  const shown = reduce ? FINAL_STAGE : stage;
  return (
    <div role="img" aria-label="Animated demo: an invoice is captured, parsed, matched to a purchase order and auto-coded."
      className="relative h-[420px] overflow-hidden rounded-xl border border-line bg-canvas sm:h-[480px] lg:h-[clamp(380px,calc(100svh-470px),600px)]">
      <div aria-hidden="true" className="bg-dots absolute inset-0 [mask-image:radial-gradient(ellipse_45%_50%_at_50%_50%,#000,transparent)]" />
      <AnimatePresence mode="popLayout">
        {shown === 0 && <CaptureCard key="capture" />}
        {shown >= 1 && <ParsedInvoice key="parsed" />}
        {shown >= 2 && <MatchedCard key="matched" />}
        {shown >= 2 && <FlaggedCard key="flagged" />}
        {shown >= 3 && <AutoCodeCard key="autocode" />}
      </AnimatePresence>
    </div>
  );
}
