import { addDays, addMonths, daysBetween, formatMoney } from "./dates";
import type { ClaimReason, Purchase } from "./purchases";

export type Severity = "urgent" | "soon" | "info";

export interface Alert {
  id: string;
  purchaseId: string;
  kind: "return" | "warranty" | "recall" | "refund";
  severity: Severity;
  title: string;
  detail: string;
  action: string;
  reason: ClaimReason;
  /** Days until the deadline. Used for sorting. */
  daysLeft: number;
}

export interface RecallNotice {
  match: string;
  title: string;
  detail: string;
}

// Invented notices for the demo. They are not real recalls.
const DEMO_RECALLS: RecallNotice[] = [
  { match: "space heater", title: "Some space heaters may overheat", detail: "Stop using it and check the maker's notice." },
  { match: "headphones", title: "Some wireless headphone batteries may swell", detail: "Stop charging it and ask about a replacement." },
];

export function matchRecall(item: string): RecallNotice | undefined {
  const name = item.toLowerCase();
  return DEMO_RECALLS.find((r) => name.includes(r.match));
}

const RETURN_WATCH_DAYS = 14;
const WARRANTY_WATCH_DAYS = 30;
const URGENT_DAYS = 7;

const plural = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const rank: Record<Severity, number> = { urgent: 0, soon: 1, info: 2 };

/** Everything that needs attention, most urgent first. */
export function deriveAlerts(purchases: Purchase[], today: string): Alert[] {
  const alerts: Alert[] = [];

  for (const p of purchases) {
    const base = { purchaseId: p.id };
    const where = `${p.item} · ${p.merchant.replace(/\.$/, "")}`;

    if (p.returnDays > 0) {
      const left = daysBetween(today, addDays(p.purchasedOn, p.returnDays));
      if (left >= 0 && left <= RETURN_WATCH_DAYS) {
        alerts.push({
          ...base, id: `${p.id}-return`, kind: "return", reason: "return", daysLeft: left,
          severity: left <= URGENT_DAYS ? "urgent" : "soon",
          title: left === 0 ? "Return window closes today" : `Return window closes in ${plural(left)}`,
          detail: `${where}. Not happy with it? This is the time to return it.`,
          action: "Start a return",
        });
      }
    }

    if (p.warrantyMonths > 0) {
      const left = daysBetween(today, addMonths(p.purchasedOn, p.warrantyMonths));
      if (left >= 0 && left <= WARRANTY_WATCH_DAYS) {
        alerts.push({
          ...base, id: `${p.id}-warranty`, kind: "warranty", reason: "warranty", daysLeft: left,
          severity: left <= URGENT_DAYS ? "urgent" : "soon",
          title: `Warranty ends in ${plural(left)}`,
          detail: `${where}. If anything is wrong with it, claim before it ends.`,
          action: "Use the warranty",
        });
      }
    }

    const recall = matchRecall(p.item);
    if (recall) {
      alerts.push({
        ...base, id: `${p.id}-recall`, kind: "recall", reason: "recall", daysLeft: Infinity,
        severity: "info",
        title: "Possible recall match (demo data)",
        detail: `${where}. ${recall.title}. This is a made-up notice, not a real recall.`,
        action: "See what to do",
      });
    }

    if (p.priceDrop && p.priceDrop > 0) {
      alerts.push({
        ...base, id: `${p.id}-refund`, kind: "refund", reason: "price-adjustment", daysLeft: Infinity,
        severity: "info",
        title: `Price dropped by ${formatMoney(p.priceDrop)}`,
        detail: `${where}. Some stores refund the difference. Many don't, so it's worth asking.`,
        action: "Ask for the difference",
      });
    }
  }

  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || a.daysLeft - b.daysLeft);
}
