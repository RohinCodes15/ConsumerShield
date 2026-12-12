"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { DURATION_MS, EASE_OUT } from "@/lib/motion";

/** Counts up to a real value once. Screen readers and tests get the final number at once, never the digits in between. */
export function AnimatedNumber({ value, testId }: { readonly value: number; readonly testId: string }) {
  const reduce = useReducedMotion();
  const current = useMotionValue(reduce ? value : 0);
  const shown = useTransform(current, (v) => Math.round(v).toString());
  useEffect(() => {
    if (reduce) { current.set(value); return; }
    const run = animate(current, value, { duration: (DURATION_MS.layout * 1.8) / 1000, ease: EASE_OUT });
    return () => run.stop();
  }, [value, reduce, current]);
  return (
    <>
      <span data-testid={testId} className="sr-only">{value}</span>
      <motion.span aria-hidden="true" className="tabular">{shown}</motion.span>
    </>
  );
}
