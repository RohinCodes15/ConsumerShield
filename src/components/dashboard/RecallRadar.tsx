"use client";

import { LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { todayIso } from "@/lib/dates";
import { checkProtection } from "@/lib/intel/client";
import { DEMO_RECALL_NOTE, RECALL_STATE_LABEL, RECHECK_SCOPE_NOTE, type RadarState } from "@/lib/protection-copy";
import type { Purchase } from "@/lib/purchases";
import { interpretRecheck, radarState, radarSummary, recheckReceipt, sortByUrgency, type RecheckOutcome } from "@/lib/recall-radar";
import { setProtection } from "@/lib/store";
import { RadarDial, RadarGlyph } from "./RadarDial";
import { RecallCard, type CheckStatus } from "./RecallCard";

const LEGEND_ORDER: readonly RadarState[] = ["listed", "possible", "incomplete", "unavailable", "skipped", "unchecked", "none"];

function messageFor(out: RecheckOutcome): string {
  if (out.kind !== "done") return out.message;
  return out.found === 0 ? "Re-check finished. No notice matched this product name." : `Re-check finished. ${out.found} notice${out.found === 1 ? "" : "s"} matched.`;
}

/** Saved products against the official CPSC and FDA lists. Re-checks are the only thing that ever contacts them. */
export function RecallRadar({ purchases }: { readonly purchases: readonly Purchase[] }) {
  const [checks, setChecks] = useState<Readonly<Record<string, CheckStatus>>>({});
  const controllers = useRef(new Map<string, AbortController>());
  const latest = useRef(purchases);
  useEffect(() => { latest.current = purchases; });
  useEffect(() => {
    const running = controllers.current;
    return () => running.forEach((c) => c.abort());
  }, []);

  const real = purchases.filter((p) => radarState(p) !== "demo");
  const ordered = sortByUrgency(real);
  const counts = radarSummary(purchases);
  const checkingIds = new Set(Object.entries(checks).flatMap(([id, c]) => (c.phase === "checking" ? [id] : [])));

  async function recheck(id: string): Promise<void> {
    const purchase = latest.current.find((p) => p.id === id);
    if (!purchase?.protection || controllers.current.has(id)) return;
    const controller = new AbortController();
    controllers.current.set(id, controller);
    setChecks((c) => ({ ...c, [id]: { phase: "checking" } }));
    let receipt;
    try { receipt = recheckReceipt(purchase); } catch {
      controllers.current.delete(id);
      setChecks((c) => ({ ...c, [id]: { phase: "error", message: "This purchase has details we cannot search with. Scan the receipt again." } }));
      return;
    }
    const result = await checkProtection(receipt, controller.signal);
    controllers.current.delete(id);
    if (controller.signal.aborted) return;
    const current = latest.current.find((p) => p.id === id);
    if (!current?.protection) return;
    const out = interpretRecheck(current.protection, result, todayIso());
    if (out.kind === "done") setProtection(id, out.protection);
    setChecks((c) => ({ ...c, [id]: { phase: out.kind, message: messageFor(out) } }));
  }

  return (
    <section id="radar" aria-labelledby="radar-title" className="scroll-mt-24 space-y-6">
      <div className="grid gap-8 md:grid-cols-[280px_1fr] md:items-center">
        <RadarDial purchases={ordered} scanning={checkingIds.size > 0} checkingIds={checkingIds} />
        <div className="space-y-4">
          <h2 id="radar-title" className="text-lead">Recall Radar</h2>
          <p className="max-w-[60ch] text-muted">Your saved products against the official CPSC and FDA recall lists. A check runs when you scan a receipt or press Re-check. Nothing runs in the background.</p>
          {ordered.length > 0 ? (
            <ul aria-label="Recall status counts" className="space-y-1.5 text-sm">
              {LEGEND_ORDER.filter((s) => counts[s] > 0).map((s) => (
                <li key={s} className="flex items-center gap-2.5"><RadarGlyph state={s} /><span className="tabular inline-block min-w-5 text-base">{counts[s]}</span>{" "}<span>{RECALL_STATE_LABEL[s]}</span></li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-canvas p-3 text-sm">{DEMO_RECALL_NOTE}</p>
          )}
          <p className="max-w-[60ch] text-sm text-muted">{RECHECK_SCOPE_NOTE}</p>
        </div>
      </div>
      {ordered.length > 0 && (
        <LayoutGroup>
          <ul aria-label="Products by recall status" className="space-y-3">
            {ordered.map((p) => (
              <motion.li key={p.id} layout="position" transition={{ type: "spring", stiffness: 160, damping: 26 }}>
                <RecallCard purchase={p} status={checks[p.id]} onRecheck={() => void recheck(p.id)} />
              </motion.li>
            ))}
          </ul>
        </LayoutGroup>
      )}
    </section>
  );
}
