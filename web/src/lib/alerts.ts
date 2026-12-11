import { addDays, daysBetween, formatDay, formatMoney } from "./dates";
import { itemKey, restockList, upcomingCheckups } from "./insights";
import type { Purchase } from "./purchases";
import type { RecallMatch } from "./recalls";

export type AlertKind = "recall" | "return" | "restock" | "checkup" | "claim";

export interface Alert {
  id: string;
  kind: AlertKind;
  urgent: boolean;
  title: string;
  detail: string;
  action: string;
  /** For recall and return alerts, which opens the message dialog. */
  purchaseId?: string;
  itemId?: string;
  recall?: RecallMatch;
  /** For the rest, where the action goes. */
  href?: string;
  sortKey: number;
}

const RETURN_WATCH_DAYS = 7;
const CHECKUP_WATCH_DAYS = 30;
const plural = (n: number, word = "day") => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Everything that needs attention: recalls first, then whatever is due soonest. */
export function deriveAlerts(purchases: Purchase[], today: string): Alert[] {
  const alerts: Alert[] = [];
  // The same product bought on many trips gets one recall alert, on its most recent receipt.
  const recalled = new Set<string>();
  const newestFirst = [...purchases].sort((a, b) => b.purchasedOn.localeCompare(a.purchasedOn));

  for (const p of newestFirst) {
    for (const item of p.items) {
      // One alert per product, showing its newest notice.
      const [recall, ...others] = p.recalls[item.id] ?? [];
      const key = itemKey(item.name);
      if (recall && !recalled.has(key)) {
        recalled.add(key);
        alerts.push({
          id: `${p.id}-${item.id}-recall`, kind: "recall", urgent: true, purchaseId: p.id, itemId: item.id, recall,
          title: `Possible recall: ${item.name}`,
          detail: others.length > 0 ? `${recall.hazard} (${others.length + 1} notices)` : recall.hazard,
          action: "See what to do", sortKey: -100,
        });
      }
    }

    if (p.returnDays > 0 && p.items.length > 0) {
      const left = daysBetween(today, addDays(p.purchasedOn, p.returnDays));
      if (left >= 0 && left <= RETURN_WATCH_DAYS) {
        alerts.push({
          id: `${p.id}-return`, kind: "return", urgent: left <= 3, purchaseId: p.id, itemId: p.items[0].id,
          title: left === 0 ? `Last day to return items from ${p.merchant}` : `${plural(left)} left to return items from ${p.merchant}`,
          detail: "Changed your mind about anything from this trip? This is the time to take it back.",
          action: "Start a return", sortKey: left,
        });
      }
    }

    if (p.reimbursement?.status === "to-submit") {
      alerts.push({
        id: `${p.id}-claim`, kind: "claim", urgent: false, href: "/app/taxes",
        title: `Claim ${p.reimbursement.amount !== null ? formatMoney(p.reimbursement.amount) : "this bill"} from ${p.merchant}`,
        detail: "Send it to your insurance, HSA or FSA so you get the money back.",
        action: "Track the claim", sortKey: 20,
      });
    }
  }

  const due = restockList(purchases, today).filter((r) => r.daysUntil <= 1);
  if (due.length > 0) {
    alerts.push({
      id: "restock", kind: "restock", urgent: false, href: "/app/plan",
      title: `${plural(due.length, "item")} to restock`,
      detail: `${due.slice(0, 4).map((r) => r.name).join(", ")}${due.length > 4 ? "…" : ""}. Based on how often you usually buy them.`,
      action: "See my list", sortKey: 5,
    });
  }

  for (const c of upcomingCheckups(purchases, today)) {
    if (c.daysUntil > CHECKUP_WATCH_DAYS) continue;
    alerts.push({
      id: `checkup-${c.provider}`, kind: "checkup", urgent: false, href: "/app/plan",
      title: c.daysUntil < 0 ? `Your ${c.kind} is overdue` : `Your ${c.kind} is due ${c.daysUntil === 0 ? "today" : `in ${plural(c.daysUntil)}`}`,
      detail: `Last visit to ${c.provider} was ${formatDay(c.lastVisit)}. Book ahead, since appointments fill up.`,
      action: "See details", sortKey: 10 + c.daysUntil,
    });
  }

  return alerts.sort((a, b) => a.sortKey - b.sortKey);
}
