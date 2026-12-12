"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ProtectionResponse } from "@/lib/intel/claims";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ClaimPanel } from "./ClaimPanel";
import type { Kind, Outcome, Tone } from "./outcomes";

const ICON: Record<Kind, IconName> = { return: "clock", warranty: "tag", recall: "alert" };
const DOT: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", quiet: "bg-line-strong" };
const SPRING = { type: "spring", stiffness: 260, damping: 28 } as const;

interface Props { readonly outcomes: readonly Outcome[]; readonly claims: ProtectionResponse["claims"] | undefined }

/** Three result cards. Opening one expands it, in place, into claim guidance for that kind. */
export function ProtectionCards({ outcomes, claims }: Props) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<Kind | null>(null);
  const current = outcomes.find((o) => o.kind === open);
  const transition = reduce ? { duration: 0 } : SPRING;

  return (
    <div>
      <AnimatePresence mode="popLayout" initial>
        {current ? (
          <motion.div key={current.kind} layoutId={`card-${current.kind}`} transition={transition} className="rounded-xl border border-shield bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-start justify-between gap-3">
              <p className="flex items-center gap-2 text-base"><span className="text-shield"><Icon name={ICON[current.kind]} /></span>{current.title}: {current.headline}</p>
              <button type="button" onClick={() => setOpen(null)} className="inline-flex items-center gap-1 text-sm underline underline-offset-4"><Icon name="arrow-left" /> Back</button>
            </div>
            <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }} className="space-y-5">
              {(claims ?? []).filter((c) => c.kind === current.kind).map((c) => <ClaimPanel key={`${c.kind}-${c.item}`} claim={c} />)}
              {!(claims ?? []).some((c) => c.kind === current.kind) && <p className="text-sm text-muted">No claim guidance was generated for this result.</p>}
            </motion.div>
          </motion.div>
        ) : (
          <motion.ul key="grid" className="grid gap-3 sm:grid-cols-3" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.1, delayChildren: reduce ? 0 : 0.5 } } }}>
            {outcomes.map((o) => (
              <motion.li key={o.kind} layoutId={`card-${o.kind}`} transition={transition} variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
                <button type="button" onClick={() => setOpen(o.kind)} aria-label={`${o.title}: ${o.headline}. Show claim guidance`}
                  className="flex w-full flex-col gap-1 rounded-xl border border-line bg-white p-4 text-left transition-colors hover:border-shield focus-visible:outline-2 focus-visible:outline-shield">
                  <span className="flex items-center gap-2 text-sm text-muted"><span className="text-shield"><Icon name={ICON[o.kind]} /></span>{o.title}<span className={`ml-auto size-2 rounded-full ${DOT[o.tone]}`} aria-hidden="true" /></span>
                  <span className="text-base">{o.headline}</span>
                  <span className="text-xs text-muted">{o.detail}</span>
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
