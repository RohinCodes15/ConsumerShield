"use client";

import { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Reveal } from "@/components/ui/Reveal";

const PATHS = [
  "M300 150 C 380 90 470 110 560 190",
  "M640 150 C 720 60 820 90 900 150",
  "M700 330 C 800 400 760 470 700 540",
  "M470 380 C 380 440 330 400 260 470",
  "M980 360 C 1030 440 960 500 900 560",
];

interface FloatProps { className: string; delay?: number; children: React.ReactNode }
const Float = ({ className, delay = 0, children }: FloatProps) => (
  <div className={`absolute rounded-lg bg-white p-3 text-[11px] shadow-[0_8px_24px_-8px_rgb(12_10_8/0.25)] motion-safe:animate-[float_7s_ease-in-out_infinite] ${className}`}
    style={{ animationDelay: `${delay}s` }}>{children}</div>
);

const Bubble = ({ who, text, className, delay }: { who: string; text: string; className: string; delay?: number }) => (
  <Float className={`flex items-center gap-2 rounded-full pr-4 text-sm ${className}`} delay={delay}>
    <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-sand text-xs">{who[0]}</span>
    <span><span className="block text-[10px] text-muted">{who}</span>{text}</span>
  </Float>
);

function Stage() {
  return (
    <>
      <Float className="left-[6%] top-[6%] w-[190px]" delay={0.4}>
        <div className="h-[150px] rounded bg-[repeating-linear-gradient(0deg,#e5e2df_0_6px,#f4f2f0_6px_12px)]" />
        <p className="mt-2 text-muted">Receipts drawer</p>
      </Float>
      <Bubble who="Sam" text="Is the return window still open?" className="left-[24%] top-[42%]" delay={1} />
      <Float className="left-[42%] top-[18%] w-[210px] -translate-x-1/2" delay={0.2}>
        <p>Start a return</p>
        {["Order number", "Email used", "Item name"].map((f) => <span key={f} className="mt-2 block rounded border border-[#ef4444] px-2 py-1 text-muted">{f}</span>)}
        <p className="mt-2 text-[#b91c1c]">We can&apos;t find that order.</p>
      </Float>
      <Float className="right-[6%] top-[8%] w-[240px]" delay={0.8}>
        <p className="text-sm">Store return policy</p>
        <div className="mt-2 space-y-1.5">{Array.from({ length: 9 }, (_, i) => <i key={i} className="block h-1 rounded-full bg-line-strong" style={{ width: `${60 + ((i * 17) % 40)}%` }} />)}</div>
      </Float>
      <Bubble who="Priya" text="Is this still under warranty?" className="right-[24%] top-[42%]" delay={1.4} />
      <Float className="bottom-[6%] left-[8%] w-[280px]" delay={0.6}>
        <p className="text-muted">Warranty tracker.xlsx</p>
        <div className="mt-2 grid grid-cols-4 gap-px bg-line">{Array.from({ length: 20 }, (_, i) => <i key={i} className="block h-4 bg-white" />)}</div>
      </Float>
      <Float className="bottom-[8%] left-[44%] w-[300px]" delay={1.1}>
        <p className="text-muted">Recall notices</p>
        <div className="mt-2 flex gap-2">{["Email", "News", "Store site"].map((a) => <span key={a} className="flex-1 rounded border border-line p-2 text-center">{a}</span>)}</div>
      </Float>
      <Float className="bottom-[10%] right-[6%] w-[190px]" delay={0.3}>
        <p className="text-sm">Inbox</p><p className="text-muted">Order updates, 214 unread</p>
      </Float>
    </>
  );
}

export function SystemsDiagram() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const scrolled = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const complete = useMotionValue(1);
  const draw = reduce ? complete : scrolled;

  return (
    <section aria-labelledby="systems-heading" className="container-page pb-28">
      <Reveal className="text-center">
        <h2 id="systems-heading" className="text-[34px] leading-10 tracking-[-0.02em] sm:text-h2 sm:leading-[50px]">Deadlines scattered everywhere</h2>
        <p className="mt-3 text-lg text-muted">This is what keeping track of one purchase looks like today.</p>
      </Reveal>
      <div ref={ref} className="relative mx-auto mt-12 hidden h-[700px] w-full max-w-[1312px] lg:block">
        <svg viewBox="0 0 1312 700" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
          {PATHS.map((d) => (
            <motion.path key={d} d={d} fill="none" stroke="#0c0a08" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="4 6"
              style={{ pathLength: draw }} />
          ))}
        </svg>
        <Stage />
      </div>
      <ul className="mx-auto mt-10 grid max-w-xl gap-3 lg:hidden">
        {["Paper receipts in a drawer", "Order numbers in old emails", "Return rules on store websites", "Warranty dates in a spreadsheet", "Recall news in the headlines"].map((t) => (
          <li key={t} className="rounded-lg border border-line bg-canvas p-4 text-base">{t}</li>
        ))}
      </ul>
    </section>
  );
}
