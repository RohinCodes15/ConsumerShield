"use client";

import { useEffect, useState } from "react";
import { CATEGORIES } from "./categories";
import { todayIso } from "./dates";
import type { Purchase } from "./purchases";
import { checkName } from "./recallQueue";
import type { RecallMatch } from "./recalls";
import { setRecalls, usePurchases } from "./store";

/** Re-checks one receipt. Keeps the previous result for any item that can't be checked right now. */
export async function recheck(p: Purchase, today: string): Promise<boolean> {
  if (!CATEGORIES[p.category].recalls) {
    if (p.checkedOn !== today) setRecalls(p.id, {}, today);
    return true;
  }
  const next: Record<string, RecallMatch[]> = {};
  let allOk = true;
  await Promise.all(p.items.map(async (item) => {
    const r = await checkName(item.name, today);
    if (r.status === "ok") next[item.id] = r.matches;
    else { next[item.id] = p.recalls[item.id] ?? []; allOk = false; }
  }));
  setRecalls(p.id, next, allOk ? today : p.checkedOn ?? "");
  return allOk;
}

export type WatchState = "idle" | "checking" | "done" | "partial";

// Receipts already tried today, so a failed lookup isn't retried in a loop. Cleared each new day.
let attemptedDay = "";
const attempted = new Set<string>();

/**
 * Looks for new recalls on every saved receipt once a day, and on any receipt added since.
 * Safe to use on several pages at once.
 */
export function useRecallWatch(): { state: WatchState; checkNow: () => void } {
  const { purchases, ready } = usePurchases();
  const [state, setState] = useState<WatchState>("idle");

  async function run(list: Purchase[]) {
    const today = todayIso();
    if (list.length === 0) { setState("done"); return; }
    setState("checking");
    const ok = await Promise.all(list.map((p) => recheck(p, today)));
    setState(ok.includes(false) ? "partial" : "done");
  }

  useEffect(() => {
    if (!ready) return;
    const today = todayIso();
    if (attemptedDay !== today) { attemptedDay = today; attempted.clear(); }
    // Start after this render, so the check never blocks the page from showing.
    const id = window.setTimeout(() => {
      const due = purchases.filter((p) => p.checkedOn !== today && !attempted.has(p.id));
      if (due.length === 0) { if (state === "idle") setState("done"); return; }
      due.forEach((p) => attempted.add(p.id));
      void run(due);
    }, 0);
    return () => window.clearTimeout(id);
  });

  return { state, checkNow: () => void run(purchases) };
}
