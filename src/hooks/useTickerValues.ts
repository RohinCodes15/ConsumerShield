"use client";

import { useEffect, useState } from "react";

export interface TickerDef {
  readonly start: number;
  readonly step: readonly [number, number];
}

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

/**
 * Live counters that creep upward on an interval. When `enabled` is false
 * (reduced motion) the values stay at their starting point.
 */
export function useTickerValues(defs: readonly TickerDef[], intervalMs: number, enabled: boolean): number[] {
  const [values, setValues] = useState<number[]>(() => defs.map((d) => d.start));

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      setValues((prev) => prev.map((v, i) => v + randomInt(defs[i].step[0], defs[i].step[1])));
    }, intervalMs);
    return () => clearInterval(id);
  }, [defs, intervalMs, enabled]);

  return values;
}
