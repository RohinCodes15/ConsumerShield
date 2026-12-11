import { addDays, addMonths, daysBetween } from "./dates";
import type { ClaimReason, Purchase } from "./purchases";

export type AlertKind = "return" | "warranty" | "recall" | "refund";
export type Severity = "urgent" | "soon" | "info";

/** A made-up notice used to demonstrate matching. It is not a real recall. */
export interface DemoRecall {
  readonly id: string;
  readonly keywords: readonly string[];
  readonly title: string;
  readonly remedy: string;
}

export const DEMO_RECALLS: readonly DemoRecall[] = [
  { id: "DEMO-R-001", keywords: ["air fryer"], title: "Air fryer handle may overheat", remedy: "Stop using it and ask the maker about a replacement handle." },
  { id: "DEMO-R-002", keywords: ["space heater", "heater"], title: "Space heater cord may fray", remedy: "Unplug it and ask the maker about a replacement cord." },
];

export interface Alert {
  readonly id: string;
  readonly purchaseId: string;
  readonly kind: AlertKind;
  readonly severity: Severity;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly reason: ClaimReason;
  readonly daysLeft?: number;
  /** Link to the official notice, for real recall matches. */
  readonly url?: string;
}

const URGENT_DAYS = 7;
const SOON_RETURN_DAYS = 14;
const SOON_WARRANTY_DAYS = 30;
const RANK: Record<Severity, number> = { urgent: 0, soon: 1, info: 2 };

export function matchRecall(item: string): DemoRecall | undefined {
  const name = item.toLowerCase();
  return DEMO_RECALLS.find((r) => r.keywords.some((k) => name.includes(k)));
}

const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

function returnAlert(p: Purchase, today: string): Alert | null {
  const deadline = p.protection ? p.protection.returnBy : addDays(p.purchasedOn, p.returnDays);
  if (!deadline || (!p.protection && p.returnDays === 0)) return null;
  const daysLeft = daysBetween(today, deadline);
  if (daysLeft < 0 || daysLeft > SOON_RETURN_DAYS) return null;
  return {
    id: `${p.id}-return`, purchaseId: p.id, kind: "return", reason: "return", daysLeft,
    severity: daysLeft <= URGENT_DAYS ? "urgent" : "soon",
    title: `Return window closes in ${plural(daysLeft)}`,
    detail: `${p.item} from ${p.merchant}. ${p.protection?.returnStatus === "verified" ? "Based on the store's published policy." : "Return windows vary, so check the store's policy."}`,
    action: "Start a return",
  };
}

function warrantyAlert(p: Purchase, today: string): Alert | null {
  const ends = p.protection ? p.protection.warrantyEnds : p.warrantyMonths === 0 ? null : addMonths(p.purchasedOn, p.warrantyMonths);
  if (!ends) return null;
  const daysLeft = daysBetween(today, ends);
  if (daysLeft < 0 || daysLeft > SOON_WARRANTY_DAYS) return null;
  return {
    id: `${p.id}-warranty`, purchaseId: p.id, kind: "warranty", reason: "warranty", daysLeft,
    severity: daysLeft <= URGENT_DAYS ? "urgent" : "soon",
    title: `Warranty ends in ${plural(daysLeft)}`,
    detail: `${p.item}. If something is wrong, now is the time to ask about coverage.`,
    action: "Ask about coverage",
  };
}

function recallAlert(p: Purchase): Alert | null {
  if (p.protection) {
    const top = [...p.protection.recalls].sort((a, b) => (a.level === b.level ? 0 : a.level === "listed" ? -1 : 1))[0];
    if (!top) return null;
    const listed = top.level === "listed";
    return {
      id: `${p.id}-recall`, purchaseId: p.id, kind: "recall", reason: "recall", url: top.url,
      severity: listed ? "urgent" : "soon",
      title: listed ? "Your model is listed in a recall notice" : "Possible recall match, not confirmed",
      detail: `${top.title} (${top.publishedOn}). ${listed ? "Check your unit's serial or date code in the notice." : "The match is based on the product name. Read the notice to see whether it covers yours."}`,
      action: "See what to ask for",
    };
  }
  const recall = matchRecall(p.item);
  if (!recall) return null;
  return {
    id: `${p.id}-recall`, purchaseId: p.id, kind: "recall", reason: "recall", severity: "urgent",
    title: "Possible recall match (demo data)",
    detail: `${recall.title}. This is a made-up notice, not a real recall.`,
    action: "See what to ask for",
  };
}

function refundAlert(p: Purchase, today: string): Alert | null {
  if (!p.priceDrop || p.priceDrop <= 0) return null;
  const windowOpen = p.protection ? (p.protection.returnBy ? daysBetween(today, p.protection.returnBy) >= 0 : false) : daysBetween(today, addDays(p.purchasedOn, p.returnDays)) >= 0;
  if (!windowOpen) return null;
  return {
    id: `${p.id}-refund`, purchaseId: p.id, kind: "refund", reason: "price-adjustment", severity: "info",
    title: `Price dropped $${p.priceDrop} since you bought`,
    detail: "Some stores adjust the price within a set window. Many don't, so ask and check their policy.",
    action: "Ask for an adjustment",
  };
}

/** All alerts for the given purchases, most urgent first. */
export function deriveAlerts(purchases: readonly Purchase[], today: string): Alert[] {
  const alerts = purchases.flatMap((p) =>
    [returnAlert(p, today), warrantyAlert(p, today), recallAlert(p), refundAlert(p, today)].filter((a): a is Alert => a !== null),
  );
  return alerts.toSorted((a, b) => RANK[a.severity] - RANK[b.severity] || (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
}
