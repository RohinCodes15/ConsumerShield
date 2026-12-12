"use client";

import { motion, useReducedMotion } from "motion/react";
import { radarState, type RadarState } from "@/lib/recall-radar";
import type { Purchase } from "@/lib/purchases";

const C = 120;
const GOLDEN_ANGLE = 137.508;
const SPRING = { type: "spring", stiffness: 120, damping: 20 } as const;
/** Distance from the centre: the closer a product sits, the more it needs reading. Nothing sits on a "clear" ring. */
const RADIUS: Record<RadarState, number> = { listed: 28, possible: 58, none: 88, incomplete: 104, unavailable: 104, skipped: 104, unchecked: 104, demo: 104 };

function place(index: number, state: RadarState) {
  const angle = ((index * GOLDEN_ANGLE) % 360) * (Math.PI / 180);
  return { x: Math.sin(angle) * RADIUS[state], y: -Math.cos(angle) * RADIUS[state] };
}

export function RadarGlyph({ state }: { readonly state: RadarState }) {
  return <svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true" focusable="false" className="shrink-0"><Blip state={state} /></svg>;
}

function Blip({ state }: { state: RadarState }) {
  if (state === "listed") return <><circle r="11" fill="none" strokeWidth="1.5" className="stroke-danger" /><circle r="6" className="fill-danger" /></>;
  if (state === "possible") return <><circle r="6.5" strokeWidth="2" className="fill-white stroke-warn" /><path d="M0 -4.5a4.5 4.5 0 000 9z" className="fill-warn" /></>;
  if (state === "none") return <circle r="5" strokeWidth="1.8" className="fill-white stroke-ink" />;
  return <circle r="5" strokeWidth="1.8" strokeDasharray="2.4 2.4" className="fill-white stroke-muted" />;
}

/**
 * Each dot is one saved product, placed by what its last real check found. The sweep turns only while a request
 * is in flight, and the pulsing ring marks the product being checked. At rest nothing moves.
 */
export function RadarDial({ purchases, scanning, checkingIds }: { readonly purchases: readonly Purchase[]; readonly scanning: boolean; readonly checkingIds: ReadonlySet<string> }) {
  const reduce = useReducedMotion() === true;
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false" className="mx-auto w-full max-w-[280px] overflow-visible">
      <defs>
        <radialGradient id="sweep-fade" cx="50%" cy="100%" r="100%"><stop offset="0%" className="[stop-color:var(--color-shield)]" stopOpacity="0" /><stop offset="100%" className="[stop-color:var(--color-shield)]" stopOpacity="0.28" /></radialGradient>
      </defs>
      <circle cx={C} cy={C} r="112" fill="none" strokeWidth="1" strokeDasharray="3 4" className="stroke-line-strong" />
      {[88, 58, 28].map((r) => <circle key={r} cx={C} cy={C} r={r} className="fill-white/60 stroke-line-strong" strokeWidth="1" />)}
      <path d={`M${C} 8V232M8 ${C}H232`} strokeWidth="1" className="stroke-line" />
      <g data-testid="radar-sweep" data-scanning={scanning ? "true" : "false"}>
        {scanning && (
          <motion.g initial={{ rotate: 0 }} animate={reduce ? { rotate: 0 } : { rotate: 360 }} transition={reduce ? { duration: 0 } : { duration: 2.6, ease: "linear", repeat: Infinity }}>
            <circle cx={C} cy={C} r="112" fill="none" stroke="none" />
            <path d={`M${C} ${C}V8A112 112 0 0 1 176 23Z`} fill="url(#sweep-fade)" />
            <path d={`M${C} ${C}V8`} strokeWidth="1.5" className="stroke-shield" />
          </motion.g>
        )}
      </g>
      <circle cx={C} cy={C} r="3" className="fill-ink" />
      {purchases.map((p, i) => {
        const state = radarState(p);
        const { x, y } = place(i, state);
        return (
          <motion.g key={p.id} initial={false} animate={{ x: C + x, y: C + y }} transition={reduce ? { duration: 0 } : SPRING}>
            {checkingIds.has(p.id) && !reduce && <motion.circle r="9" fill="none" strokeWidth="1.5" className="stroke-shield" initial={{ scale: 0.8, opacity: 0.9 }} animate={{ scale: 2, opacity: 0 }} transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }} />}
            <Blip state={state} />
          </motion.g>
        );
      })}
    </svg>
  );
}
