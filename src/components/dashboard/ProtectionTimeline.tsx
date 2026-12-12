"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { daysBetween, formatDay } from "@/lib/dates";
import { LEGACY_EVIDENCE, STALE_NOTE, TRUST_MEANING } from "@/lib/protection-copy";
import type { Purchase } from "@/lib/purchases";
import { deriveTimeline, isOpenDeadline, nextDeadline, todayProgress, type TimelineEvent } from "@/lib/timeline";
import { TrustChip } from "./TrustChip";
import { TrustGlyph } from "./TrustGlyph";

const RING = 17;
const URGENT_DAYS = 7;
const SOON_DAYS = 14;
const SPRING = { type: "spring", stiffness: 140, damping: 22, mass: 0.9 } as const;

/** How much of the window from purchase to deadline is still left. */
function remainingFraction(purchasedOn: string, event: TimelineEvent): number {
  if (!event.date || event.daysLeft === null) return 0;
  const total = daysBetween(purchasedOn, event.date);
  return total <= 0 ? 0 : Math.min(1, Math.max(0, event.daysLeft / total));
}

function Ring({ event, purchasedOn, instant }: { event: TimelineEvent; purchasedOn: string; instant: boolean }) {
  const open = isOpenDeadline(event);
  const left = event.daysLeft ?? 0;
  const tone = left <= URGENT_DAYS ? "stroke-danger" : left <= SOON_DAYS ? "stroke-warn" : "stroke-shield";
  return (
    <svg viewBox="0 0 38 38" aria-hidden="true" focusable="false" className="absolute inset-0 -rotate-90">
      <circle cx="19" cy="19" r={RING} fill="none" strokeWidth="2" className="stroke-line" />
      {open && (
        <motion.circle cx="19" cy="19" r={RING} fill="none" strokeWidth="3" strokeLinecap="round" className={tone}
          initial={{ pathLength: 0 }} whileInView={{ pathLength: Math.max(0.04, remainingFraction(purchasedOn, event)) }}
          viewport={{ once: true }} transition={instant ? { duration: 0 } : { ...SPRING, delay: 0.1 }} />
      )}
    </svg>
  );
}

function Evidence({ event }: { event: TimelineEvent }) {
  const { source } = event;
  return (
    <div className="space-y-3 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-base">{event.title}</span>
        {event.trust ? <TrustChip trust={event.trust} /> : <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">You confirmed this date</span>}
      </p>
      <p>{event.summary}</p>
      {event.trust && <p className="text-muted">{TRUST_MEANING[event.trust]}</p>}
      {event.basis && <p>{event.basis}</p>}
      {event.legacy && <p className="rounded-lg bg-canvas p-3">{LEGACY_EVIDENCE}</p>}
      {event.caveats.length > 0 && <ul className="list-disc space-y-1 pl-5 text-muted">{event.caveats.map((c) => <li key={c}>{c}</li>)}</ul>}
      {source && (
        <div className="space-y-1.5 border-t border-dashed border-line-strong pt-3">
          <a href={source.url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">Official source: {new URL(source.url).hostname}</a>
          <p className="text-muted">Retrieved {formatDay(source.retrievedOn)}{source.effectiveOn ? `. Policy effective ${formatDay(source.effectiveOn)}` : ""}.</p>
          {source.quote && <blockquote className="border-l-2 border-line-strong pl-3 text-muted">{source.quote}</blockquote>}
          {source.stale && <p className="rounded-lg bg-warn-soft p-3 text-warn">{STALE_NOTE}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * A purchase's protections along one rail: purchase, then each deadline in date order, then ones with no verified date.
 * Horizontal from md up, vertical below. Each milestone opens its evidence.
 */
export function ProtectionTimeline({ purchase, today }: { readonly purchase: Purchase; readonly today: string }) {
  const events = deriveTimeline(purchase, today);
  const initial = (nextDeadline(events) ?? events.find((e) => e.kind !== "purchased"))?.id ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(initial);
  const panelId = useId();
  const reduce = useReducedMotion();
  const instant = reduce === true;
  const selected = events.find((e) => e.id === selectedId);
  const progress = todayProgress(events, today);
  const count = events.length;

  return (
    <div>
      <ol aria-label={`Protection timeline for ${purchase.item}`} style={{ "--n": count } as React.CSSProperties}
        className="relative flex list-none flex-col gap-4 p-0 md:flex-row md:gap-0">
        <span aria-hidden="true" className="absolute bottom-[19px] left-[18px] top-[19px] w-0.5 bg-line md:hidden" />
        <motion.span aria-hidden="true" className="absolute bottom-[19px] left-[18px] top-[19px] w-0.5 origin-top bg-ink md:hidden"
          initial={{ scaleY: 0 }} whileInView={{ scaleY: progress }} viewport={{ once: true }} transition={instant ? { duration: 0 } : { ...SPRING, delay: 0.05 }} />
        <span aria-hidden="true" className="absolute top-[18px] hidden h-0.5 bg-line md:block md:left-[calc(100%/(var(--n)*2))] md:right-[calc(100%/(var(--n)*2))]" />
        <motion.span aria-hidden="true" className="absolute top-[18px] hidden h-0.5 origin-left bg-ink md:block md:left-[calc(100%/(var(--n)*2))] md:right-[calc(100%/(var(--n)*2))]"
          initial={{ scaleX: 0 }} whileInView={{ scaleX: progress }} viewport={{ once: true }} transition={instant ? { duration: 0 } : { ...SPRING, delay: 0.05 }} />
        {events.map((event) => {
          const active = event.id === selectedId;
          return (
            <li key={event.id} className="relative md:flex-1">
              <button type="button" aria-expanded={active} aria-controls={active ? panelId : undefined} onClick={() => setSelectedId(active ? null : event.id)}
                className="group flex w-full items-start gap-3 rounded-lg p-1 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-shield md:flex-col md:items-center md:text-center">
                <span className="relative grid size-[38px] shrink-0 place-items-center rounded-full bg-white">
                  <Ring event={event} purchasedOn={purchase.purchasedOn} instant={instant} />
                  <TrustGlyph trust={event.trust} />
                  {active && <motion.span layoutId={`ring-${purchase.id}`} aria-hidden="true" transition={instant ? { duration: 0 } : SPRING} className="absolute -inset-[3px] rounded-full border-2 border-ink" />}
                </span>
                <span className="block min-w-0 space-y-1 md:px-2">
                  <span className="block text-sm">{event.title}</span>
                  {event.trust ? <TrustChip trust={event.trust} /> : <span className="block text-xs text-muted">{formatDay(purchase.purchasedOn)}</span>}
                  {event.kind !== "purchased" && <span className="block text-xs leading-5 text-muted">{event.summary}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <motion.div layout transition={instant ? { duration: 0 } : SPRING}>
        <AnimatePresence mode="wait" initial={false}>
          {selected && (
            <motion.div key={selected.id} id={panelId} role="region" aria-label={`Evidence for ${selected.title}`}
              initial={{ y: 6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0.4 }} transition={{ duration: instant ? 0 : 0.2 }}
              className="mt-4 rounded-lg bg-canvas p-4">
              <Evidence event={selected} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
