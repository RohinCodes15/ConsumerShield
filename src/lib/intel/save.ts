import { daysBetween } from "../dates";
import type { Purchase, SavedProtection } from "../purchases";
import type { ClaimGuidance } from "./claims";
import type { ItemProtection, ProtectionResult } from "./protect";
import type { VerifiedReceipt } from "./schema";

const MAX_SAVED_RECALLS = 3;

type WithClaims = ProtectionResult & { readonly claims: readonly ClaimGuidance[] };

function snapshot(result: WithClaims, item: ItemProtection, index: number): SavedProtection {
  const recalls = item.recall.status === "ok"
    ? item.recall.matches.slice(0, MAX_SAVED_RECALLS).map((m) => ({ title: m.notice.title, url: m.notice.url, publishedOn: m.notice.publishedOn, level: m.level }))
    : [];
  const returns = item.returns ?? result.returns;
  return {
    returnBy: returns.status === "unknown" ? null : returns.deadline,
    returnStatus: returns.status,
    warrantyEnds: item.warranty.endsOn, warrantyStatus: item.warranty.status,
    recalls, recallCheck: item.recall.status === "ok" ? "ok" : item.recall.status,
    // Store-wide return guidance (item null) plus this line's own warranty and recall guidance.
    claims: result.claims.filter((c) => c.lineIndex === undefined ? c.item === null || c.item === item.name : c.lineIndex === index),
  };
}

/** One saved purchase per receipt line, each carrying what the pipeline found for it. */
export function purchasesFromProtection(receipt: VerifiedReceipt, result: WithClaims, newId: () => string): Purchase[] {
  return result.items.map((item, i) => {
    const line = receipt.items[i];
    const protection = snapshot(result, item, i);
    return {
      id: newId(), source: "receipt-scan", merchant: receipt.merchant, item: item.name,
      price: Math.max(0, line.totalCents) / 100, purchasedOn: receipt.purchaseDate,
      returnDays: protection.returnBy ? Math.max(0, daysBetween(receipt.purchaseDate, protection.returnBy)) : 0,
      warrantyMonths: 0, protection,
    };
  });
}
