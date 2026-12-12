import { addDays, addMonths, daysBetween, formatDay } from "./dates";
import { DEMO_NOTE, NO_RETURN_POLICY, NO_WARRANTY_TERM, type Trust } from "./protection-copy";
import type { Purchase, SavedSource } from "./purchases";

export type { Trust };

export type EventKind = "purchased" | "return" | "warranty";

export interface EvidenceSource {
  readonly url: string;
  readonly retrievedOn: string;
  readonly effectiveOn: string | null;
  readonly quote: string | null;
  /** The page was last read long enough ago that the policy may have changed. */
  readonly stale: boolean;
}

export interface TimelineEvent {
  readonly id: string;
  readonly kind: EventKind;
  readonly title: string;
  readonly date: string | null;
  /** Null for the purchase itself, which is a fact the user confirmed, not a protection. */
  readonly trust: Trust | null;
  readonly daysLeft: number | null;
  readonly summary: string;
  readonly basis: string | null;
  readonly caveats: readonly string[];
  readonly source: EvidenceSource | null;
  /** Saved before evidence was kept, so there is nothing more to show. */
  readonly legacy: boolean;
  readonly demo: boolean;
}

const STALE_AFTER_DAYS = 90;
const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

function evidence(source: SavedSource | undefined, today: string): EvidenceSource | null {
  if (!source) return null;
  return { url: source.url, retrievedOn: source.retrievedOn, effectiveOn: source.effectiveOn, quote: source.quote, stale: daysBetween(source.retrievedOn, today) > STALE_AFTER_DAYS };
}

/** The date decides expiry, not the saved word: a window that was open when saved may have closed since. */
function trustOf(status: string, date: string | null, today: string, source: SavedSource | undefined): Trust {
  if (!date) return "unknown";
  if (daysBetween(today, date) < 0) return "expired";
  if (status === "unknown") return "unknown";
  if (status === "verified") return "verified";
  return source?.verification === "reported" ? "reported" : "estimated";
}

function deadlineSummary(label: string, date: string, daysLeft: number): string {
  if (daysLeft < 0) return `${label} closed ${formatDay(date)}`;
  if (daysLeft === 0) return `${label} closes today`;
  return `${label} open until ${formatDay(date)}, ${plural(daysLeft)} left`;
}

interface Fields {
  readonly date: string | null; readonly status: string; readonly basis: string | undefined;
  readonly caveats: readonly string[] | undefined; readonly source: SavedSource | undefined;
}

function build(p: Purchase, kind: "return" | "warranty", today: string, f: Fields): TimelineEvent {
  const demo = !p.protection;
  const title = kind === "return" ? "Return window" : "Warranty";
  const trust = trustOf(f.status, f.date, today, f.source);
  const daysLeft = f.date ? daysBetween(today, f.date) : null;
  const unknownText = kind === "return" ? NO_RETURN_POLICY : NO_WARRANTY_TERM;
  const label = kind === "return" ? "Return window" : "Warranty";
  return {
    id: `${p.id}:${kind}`, kind, title, date: f.date, trust: demo && trust === "unknown" ? "unknown" : trust, daysLeft,
    summary: f.date && daysLeft !== null ? deadlineSummary(label, f.date, daysLeft) : unknownText,
    basis: f.basis ?? (demo ? DEMO_NOTE : null), caveats: f.caveats ?? [], source: evidence(f.source, today),
    legacy: !demo && f.basis === undefined, demo,
  };
}

/** The return window for one purchase, or null when a demo purchase has none on record. */
export function returnEvent(p: Purchase, today: string): TimelineEvent | null {
  const prot = p.protection;
  if (prot) return build(p, "return", today, { date: prot.returnBy, status: prot.returnStatus, basis: prot.returnBasis, caveats: prot.returnCaveats, source: prot.returnSource });
  if (p.returnDays === 0) return null;
  return build(p, "return", today, { date: addDays(p.purchasedOn, p.returnDays), status: "estimated", basis: undefined, caveats: undefined, source: undefined });
}

/** The warranty for one purchase, or null when a demo purchase has none on record. */
export function warrantyEvent(p: Purchase, today: string): TimelineEvent | null {
  const prot = p.protection;
  if (prot) return build(p, "warranty", today, { date: prot.warrantyEnds, status: prot.warrantyStatus, basis: prot.warrantyBasis, caveats: prot.warrantyCaveats, source: prot.warrantySource });
  if (p.warrantyMonths === 0) return null;
  return build(p, "warranty", today, { date: addMonths(p.purchasedOn, p.warrantyMonths), status: "estimated", basis: undefined, caveats: undefined, source: undefined });
}

const byDate = (a: TimelineEvent, b: TimelineEvent) => (a.date ?? "9999-12-31").localeCompare(b.date ?? "9999-12-31");

/** Purchase first, then dated deadlines by date, then deadlines with no verified date. Alerts read the same events. */
export function deriveTimeline(p: Purchase, today: string): TimelineEvent[] {
  const purchased: TimelineEvent = {
    id: `${p.id}:purchased`, kind: "purchased", title: "Purchased", date: p.purchasedOn, trust: null, daysLeft: null,
    summary: `Bought ${formatDay(p.purchasedOn)}`, basis: null, caveats: [], source: null, legacy: false, demo: !p.protection,
  };
  const deadlines = [returnEvent(p, today), warrantyEvent(p, today)].filter((e): e is TimelineEvent => e !== null);
  return [purchased, ...deadlines.toSorted(byDate)];
}

export const isOpenDeadline = (e: TimelineEvent): boolean => e.kind !== "purchased" && e.date !== null && e.daysLeft !== null && e.daysLeft >= 0 && e.trust !== "unknown";

/** The soonest protection that is still open. */
export function nextDeadline(events: readonly TimelineEvent[]): TimelineEvent | undefined {
  return events.filter(isOpenDeadline).toSorted(byDate)[0];
}

/**
 * Where today falls along the rail, from 0 (the purchase) to 1 (the last event). Events are evenly spaced, so this
 * is a position in event order, stretched by dates within a gap. It never passes the last dated event.
 */
export function todayProgress(events: readonly TimelineEvent[], today: string): number {
  if (events.length < 2) return 0;
  const dated = events.map((e, i) => ({ i, date: e.date })).filter((e): e is { i: number; date: string } => e.date !== null);
  if (dated.length < 2) return 0;
  let position = dated[dated.length - 1].i;
  for (let k = 0; k < dated.length - 1; k++) {
    const from = dated[k];
    const to = dated[k + 1];
    if (today <= to.date) {
      const span = daysBetween(from.date, to.date);
      const t = span <= 0 ? 1 : Math.min(1, Math.max(0, daysBetween(from.date, today) / span));
      position = from.i + (to.i - from.i) * t;
      break;
    }
  }
  return Math.min(1, position / (events.length - 1));
}

export interface PurchaseGroup {
  readonly key: string;
  /** Null for demo and older rows, which have no receipt to group by. */
  readonly receiptId: string | null;
  readonly merchant: string;
  readonly purchasedOn: string;
  readonly purchases: readonly Purchase[];
  readonly next: TimelineEvent | undefined;
}

const nextOf = (p: Purchase, today: string) => nextDeadline(deriveTimeline(p, today));
const rank = (e: TimelineEvent | undefined) => e?.daysLeft ?? Number.POSITIVE_INFINITY;

/** Lines of one scan sit together; groups and lines are ordered by their soonest open deadline, then newest purchase. */
export function groupPurchases(purchases: readonly Purchase[], today: string): PurchaseGroup[] {
  const buckets = new Map<string, Purchase[]>();
  for (const p of purchases) {
    const key = p.receiptId ?? `single:${p.id}`;
    buckets.set(key, [...(buckets.get(key) ?? []), p]);
  }
  const groups = [...buckets.entries()].map(([key, lines]): PurchaseGroup => {
    const ordered = lines.toSorted((a, b) => rank(nextOf(a, today)) - rank(nextOf(b, today)));
    return { key, receiptId: ordered[0].receiptId ?? null, merchant: ordered[0].merchant, purchasedOn: ordered[0].purchasedOn, purchases: ordered, next: nextOf(ordered[0], today) };
  });
  return groups.toSorted((a, b) => rank(a.next) - rank(b.next) || b.purchasedOn.localeCompare(a.purchasedOn));
}
