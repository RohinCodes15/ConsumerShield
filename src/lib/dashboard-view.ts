import { radarState } from "./recall-radar";
import type { Purchase } from "./purchases";
import { deriveTimeline, isOpenDeadline, nextDeadline } from "./timeline";

export type PurchaseFilter = "all" | "open" | "soon" | "expired" | "recall";
export interface ViewQuery { readonly filter: PurchaseFilter; readonly query: string }
export interface SummaryCounts { readonly purchases: number; readonly receipts: number; readonly openDeadlines: number; readonly closingSoon: number; readonly recallToRead: number }

const SOON_DAYS = 7;

const hasOpen = (p: Purchase, today: string) => deriveTimeline(p, today).some(isOpenDeadline);
const closesSoon = (p: Purchase, today: string) => (nextDeadline(deriveTimeline(p, today))?.daysLeft ?? Infinity) <= SOON_DAYS;
const hasExpired = (p: Purchase, today: string) => deriveTimeline(p, today).some((e) => e.trust === "expired");
const needsRecallRead = (p: Purchase) => radarState(p) === "listed" || radarState(p) === "possible";

/** Real numbers from the saved purchases, by the same rules the timeline and radar use. Nothing is scored or estimated. */
export function summaryCounts(purchases: readonly Purchase[], today: string): SummaryCounts {
  return {
    purchases: purchases.length,
    receipts: new Set(purchases.map((p) => p.receiptId ?? `single:${p.id}`)).size,
    openDeadlines: purchases.filter((p) => hasOpen(p, today)).length,
    closingSoon: purchases.filter((p) => closesSoon(p, today)).length,
    recallToRead: purchases.filter(needsRecallRead).length,
  };
}

const MATCH: Record<Exclude<PurchaseFilter, "all">, (p: Purchase, today: string) => boolean> = {
  open: hasOpen,
  soon: closesSoon,
  expired: hasExpired,
  recall: (p) => needsRecallRead(p),
};

/** Filter, then search the store and item names. The search text is matched as plain text, never as a pattern. */
export function filterPurchases(purchases: readonly Purchase[], today: string, { filter, query }: ViewQuery): Purchase[] {
  const needle = query.trim().toLowerCase();
  return purchases.filter((p) =>
    (filter === "all" || MATCH[filter](p, today)) &&
    (needle === "" || `${p.merchant} ${p.item}`.toLowerCase().includes(needle)));
}
