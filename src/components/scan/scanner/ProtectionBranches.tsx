"use client";

import { motion, useReducedMotion } from "motion/react";
import { ShieldMark } from "./ShieldMark";
import type { Outcome, Tone } from "./outcomes";

// Columns sit at x = 50, 150, 250 of a 300-wide box, matching a three-column grid of cards below.
const PATHS = ["M150 4 C150 46 50 36 50 86", "M150 4 L150 86", "M150 4 C150 46 250 36 250 86"] as const;
const TONE: Record<Tone, string> = { ok: "var(--color-ok)", warn: "var(--color-warn)", quiet: "var(--color-line-strong)" };

interface Props { readonly outcomes: readonly Outcome[] | null; readonly caption?: React.ReactNode; readonly gaps?: boolean; readonly title?: string }

/** Branches run while official sources are queried (outcomes null) and settle once real results exist. */
export function ProtectionBranches({ outcomes, caption, gaps = false, title }: Props) {
  const reduce = useReducedMotion();
  const done = outcomes !== null;
  return (
    <div className="relative" role="img" aria-label={done ? `${title ?? "Analysis complete"}: return, warranty and recall results below.` : "Checking return, warranty and recall sources."}>
      <div className="flex flex-col items-center gap-1 text-center"><ShieldMark size={56} checked={done && !gaps} working={!done} />{caption}</div>
      <svg viewBox="0 0 300 90" preserveAspectRatio="none" className="mt-3 hidden h-[72px] w-full sm:block" fill="none" aria-hidden="true">
        {PATHS.map((d, i) => (
          <g key={d}>
            <motion.path d={d} stroke={done ? TONE[outcomes[i].tone] : "var(--color-line-strong)"} strokeWidth="1.5" vectorEffect="non-scaling-stroke"
              initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.15 * i, ease: [0.16, 1, 0.3, 1] }} />
            {!done && <path d={d} stroke="var(--color-shield)" strokeWidth="1.5" strokeDasharray="6 10" vectorEffect="non-scaling-stroke" className="motion-safe:animate-dash" />}
          </g>
        ))}
      </svg>
      {done && outcomes.map((o, i) => (
        <motion.span key={o.kind} aria-hidden="true" className="absolute bottom-0 hidden size-2.5 -translate-x-1/2 rounded-full sm:block" style={{ left: `${(i * 2 + 1) * (100 / 6)}%`, background: TONE[o.tone] }}
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16, delay: reduce ? 0 : 0.7 + 0.12 * i }} />
      ))}
    </div>
  );
}
