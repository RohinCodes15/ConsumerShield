import { addDays, daysBetween } from "./dates";
import type { ClaimReason, Purchase } from "./purchases";
import type { RecallMatch } from "./recalls";

export interface Alert {
  id: string;
  purchaseId: string;
  itemId: string;
  kind: ClaimReason;
  urgent: boolean;
  title: string;
  detail: string;
  action: string;
  recall?: RecallMatch;
  sortKey: number;
}

const RETURN_WATCH_DAYS = 7;

const plural = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Everything that needs attention. Recalls come first, then returns closing soonest. */
export function deriveAlerts(purchases: Purchase[], today: string): Alert[] {
  const alerts: Alert[] = [];

  for (const p of purchases) {
    for (const item of p.items) {
      // One alert per item, showing its newest notice.
      const [recall, ...others] = p.recalls[item.id] ?? [];
      if (recall) {
        alerts.push({
          id: `${p.id}-${item.id}-recall`, purchaseId: p.id, itemId: item.id, kind: "recall", urgent: true, recall,
          title: `Possible recall: ${item.name}`,
          detail: others.length > 0 ? `${recall.hazard} (${others.length + 1} notices)` : recall.hazard,
          action: "See what to do",
          sortKey: -1,
        });
      }
    }

    if (p.returnDays > 0 && p.items.length > 0) {
      const left = daysBetween(today, addDays(p.purchasedOn, p.returnDays));
      if (left >= 0 && left <= RETURN_WATCH_DAYS) {
        alerts.push({
          id: `${p.id}-return`, purchaseId: p.id, itemId: p.items[0].id, kind: "return", urgent: left <= 3,
          title: left === 0 ? `Last day to return items from ${p.merchant}` : `${plural(left)} left to return items from ${p.merchant}`,
          detail: `Changed your mind about anything you bought on this trip? This is the time to take it back.`,
          action: "Start a return",
          sortKey: left,
        });
      }
    }
  }

  return alerts.sort((a, b) => a.sortKey - b.sortKey);
}
