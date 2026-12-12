"use client";

import { motion, useReducedMotion } from "motion/react";

const SHIELD = "M8 1.8l5 2v4.2c0 3-2.1 5-5 6.2-2.9-1.2-5-3.2-5-6.2V3.8z";
const CHECK = "M5.8 8l1.7 1.7 2.7-3";

interface Props { readonly size?: number; readonly checked?: boolean; readonly working?: boolean; readonly className?: string }

/** Outline draws in once. `checked` draws the tick, which the flow only sets after a real result arrives. */
export function ShieldMark({ size = 64, checked = false, working = false, className }: Props) {
  const reduce = useReducedMotion();
  const draw = (delay: number) => (reduce ? { duration: 0 } : { duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] as const });
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`${className ?? ""} ${working ? "motion-safe:animate-pulse-dot" : ""}`}>
      <motion.path d={SHIELD} stroke="var(--color-shield)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw(0)} />
      <motion.path d={SHIELD} fill="var(--color-shield)" stroke="none" initial={false} animate={{ opacity: checked ? 0.12 : 0.05 }} transition={{ duration: 0.5 }} />
      <motion.path d={CHECK} stroke="var(--color-shield)" strokeWidth="1.1" initial={false} animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={draw(0.15)} />
    </svg>
  );
}
