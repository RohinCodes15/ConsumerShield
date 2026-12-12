import { formatDay } from "./dates";
import type { ProtectionResponse } from "./intel/claims";
import { savedRecall, savedSources } from "./intel/save";
import { VerifiedReceiptSchema, type ApiResult, type VerifiedReceipt } from "./intel/schema";
import { DEMO_RECALL_NOTE, INCOMPLETE_NOTE, NO_MATCH_SUFFIX, SKIPPED_NOTE, UNAVAILABLE_NOTE, UNCHECKED_NOTE, type RadarState } from "./protection-copy";
import type { Purchase, SavedProtection } from "./purchases";

export type { RadarState };
export type SavedRecall = SavedProtection["recalls"][number];

const MAX_KEPT_NOTICES = 5;
const MAX_CENTS = 10_000_000;

/** Only CPSC can list a receipt's model. FDA records carry no model, so they stay "possible" whatever was saved. */
export const effectiveLevel = (r: SavedRecall): "listed" | "possible" => (r.source === "fda" ? "possible" : r.level);

export function radarState(p: Purchase): RadarState {
  const prot = p.protection;
  if (!prot) return p.source === "receipt-scan" ? "unchecked" : "demo";
  if (prot.recallCheck === "unavailable") return "unavailable";
  if (prot.recallCheck === "skipped") return "skipped";
  if (prot.recalls.some((r) => effectiveLevel(r) === "listed")) return "listed";
  if (prot.recalls.length > 0) return "possible";
  return prot.recallPartial ? "incomplete" : "none";
}

/** Names the sources that actually answered. An older save that kept none says so generally rather than guessing. */
export function noMatchLine(p: Purchase): string {
  const sources = p.protection?.recallSources ?? [];
  const names = [sources.includes("CPSC") ? "CPSC" : null, sources.includes("FDA food") ? "FDA" : null].filter(Boolean).join(" and ");
  const date = p.protection?.recallCheckedOn;
  return `No listed recall found in ${names || "the official lists we searched"}${date ? ` as of ${formatDay(date)}` : ""}. ${NO_MATCH_SUFFIX}`;
}

const RANK: Record<RadarState, number> = { listed: 0, possible: 1, incomplete: 2, unavailable: 2, skipped: 3, unchecked: 3, none: 4, demo: 5 };
export const sortByUrgency = (purchases: readonly Purchase[]): Purchase[] =>
  purchases.toSorted((a, b) => RANK[radarState(a)] - RANK[radarState(b)]);

export function radarSummary(purchases: readonly Purchase[]): Record<RadarState, number> {
  const counts: Record<RadarState, number> = { listed: 0, possible: 0, none: 0, incomplete: 0, unavailable: 0, skipped: 0, unchecked: 0, demo: 0 };
  for (const p of purchases) counts[radarState(p)] += 1;
  return counts;
}

/** A one-line receipt built from saved facts only: the name, price, and the model or barcode when the receipt line had one. No receipt text is kept or sent. */
export function recheckReceipt(p: Purchase): VerifiedReceipt {
  return VerifiedReceiptSchema.parse({
    merchant: p.merchant.slice(0, 80), purchaseDate: p.purchasedOn,
    items: [{ name: p.item.slice(0, 120), quantity: 1, totalCents: Math.min(MAX_CENTS, Math.max(0, Math.round(p.price * 100))), ...(p.model ? { model: p.model } : {}), ...(p.upc ? { upc: p.upc } : {}) }],
    subtotalCents: null, taxCents: null, discountCents: null, totalCents: null, printedReturnDays: null,
    confidence: { merchant: 0, purchaseDate: 0, items: 0, totals: 0, overall: 0 }, issues: [], extractor: "manual",
  });
}

export type RecheckOutcome =
  | { readonly kind: "done"; readonly protection: SavedProtection; readonly found: number }
  | { readonly kind: "unavailable"; readonly message: string }
  | { readonly kind: "rate-limited"; readonly message: string }
  | { readonly kind: "error"; readonly message: string };

const noticeKey = (r: SavedRecall) => r.noticeId ?? r.url;

/** Fresh matches join what was saved. A name-only search cannot see the model, so it never removes an earlier match. */
function mergeNotices(saved: readonly SavedRecall[], fresh: readonly SavedRecall[]): SavedRecall[] {
  const byKey = new Map(saved.map((r) => [noticeKey(r), r] as const));
  for (const r of fresh) {
    const before = byKey.get(noticeKey(r));
    byKey.set(noticeKey(r), { ...r, level: before?.level === "listed" || r.level === "listed" ? "listed" : "possible" });
  }
  const rank = (r: SavedRecall) => (effectiveLevel(r) === "listed" ? 0 : 1);
  return [...byKey.values()].sort((a, b) => rank(a) - rank(b) || b.publishedOn.localeCompare(a.publishedOn)).slice(0, MAX_KEPT_NOTICES);
}

/** Turns the server's answer into a saved update, or an honest reason nothing changed. Failures never overwrite earlier results. */
export function interpretRecheck(prev: SavedProtection, result: ApiResult<ProtectionResponse>, today: string): RecheckOutcome {
  if (!result.ok) return { kind: result.code === "rate-limited" ? "rate-limited" : "error", message: result.message };
  const recall = result.data.items[0]?.recall;
  if (!recall || recall.status !== "ok") {
    return { kind: "unavailable", message: recall?.reason ?? "The official recall services did not respond." };
  }
  const fresh = recall.matches.map(savedRecall);
  return {
    kind: "done", found: fresh.length,
    protection: {
      ...prev, recalls: mergeNotices(prev.recalls, fresh), recallCheck: "ok", recallCheckedOn: today,
      recallPartial: recall.partial, recallSources: savedSources(recall.checked),
    },
  };
}

/** The plain sentence for states that have no notice to show. */
export function stateNote(p: Purchase): string | null {
  switch (radarState(p)) {
    case "none": return noMatchLine(p);
    case "incomplete": return INCOMPLETE_NOTE;
    case "unavailable": return UNAVAILABLE_NOTE;
    case "skipped": return SKIPPED_NOTE;
    case "unchecked": return UNCHECKED_NOTE;
    case "demo": return DEMO_RECALL_NOTE;
    default: return null;
  }
}
