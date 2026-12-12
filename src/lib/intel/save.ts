import { daysBetween } from "../dates";
import { SAVED_LIMITS, type Purchase, type SavedProtection, type SavedSource } from "../purchases";
import { SavedClaimSchema, type ClaimGuidance, type SavedClaim } from "./claims";
import type { RecallMatch } from "./match";
import type { SourceRef } from "./policy";
import type { ItemProtection, ProtectionResult } from "./protect";
import type { VerifiedReceipt } from "./schema";

const MAX_SAVED_RECALLS = 3;

/** Only the two known source names are saved. */
export const savedSources = (checked: readonly string[]): ("CPSC" | "FDA food")[] =>
  (["CPSC", "FDA food"] as const).filter((s) => checked.includes(s));

type WithClaims = ProtectionResult & { readonly claims: readonly ClaimGuidance[] };

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const clipAll = (texts: readonly string[]) => texts.slice(0, SAVED_LIMITS.caveats).map((t) => clip(t, SAVED_LIMITS.caveat));
const savedSource = (source: SourceRef | null): SavedSource | undefined =>
  source ? { url: source.url, verification: source.verification, retrievedOn: source.retrievedOn, effectiveOn: source.effectiveOn, quote: source.quote === null ? null : clip(source.quote, SAVED_LIMITS.quote) } : undefined;
/** The claim message is rebuilt from saved facts when it is needed, so it is dropped here rather than stored. */
const withoutMessage = (claims: readonly ClaimGuidance[]): SavedClaim[] => SavedClaimSchema.array().parse(claims);

/** One matched notice as saved: enough official evidence to read without searching again. */
export function savedRecall(m: RecallMatch): SavedProtection["recalls"][number] {
  return {
    title: m.notice.title, url: m.notice.url, publishedOn: m.notice.publishedOn, level: m.level,
    source: m.notice.source, noticeId: clip(m.notice.id, SAVED_LIMITS.id),
    ...(m.notice.hazard ? { hazard: clip(m.notice.hazard, SAVED_LIMITS.caveat) } : {}),
    ...(m.notice.remedy ? { remedy: clip(m.notice.remedy, SAVED_LIMITS.caveat) } : {}),
    evidence: clipAll(m.evidence),
  };
}

function snapshot(result: WithClaims, item: ItemProtection, index: number): SavedProtection {
  const recalls = item.recall.status === "ok"
    ? item.recall.matches.slice(0, MAX_SAVED_RECALLS).map(savedRecall)
    : [];
  const returns = item.returns ?? result.returns;
  return {
    returnBy: returns.status === "unknown" ? null : returns.deadline,
    returnStatus: returns.status,
    warrantyEnds: item.warranty.endsOn, warrantyStatus: item.warranty.status,
    recalls, recallCheck: item.recall.status === "ok" ? "ok" : item.recall.status,
    recallCheckedOn: result.generatedOn, recallPartial: item.recall.status === "ok" ? item.recall.partial : undefined,
    recallSources: item.recall.status === "ok" ? savedSources(item.recall.checked) : undefined, generatedOn: result.generatedOn,
    returnBasis: clip(returns.basis, SAVED_LIMITS.basis), returnCaveats: clipAll(returns.caveats), returnSource: savedSource(returns.source),
    warrantyBasis: clip(item.warranty.basis, SAVED_LIMITS.basis), warrantyCaveats: clipAll(item.warranty.caveats), warrantySource: savedSource(item.warranty.source),
    // Store-wide return guidance (item null) plus this line's own warranty and recall guidance.
    claims: withoutMessage(result.claims.filter((c) => c.lineIndex === undefined ? c.item === null || c.item === item.name : c.lineIndex === index)),
  };
}

/** One saved purchase per receipt line, each carrying what the pipeline found for it. Lines of one scan share a random receipt id. */
export function purchasesFromProtection(receipt: VerifiedReceipt, result: WithClaims, newId: () => string): Purchase[] {
  const receiptId = newId();
  return result.items.map((item, i) => {
    const line = receipt.items[i];
    const protection = snapshot(result, item, i);
    return {
      id: newId(), receiptId, lineKey: `${receiptId}:${i}`, source: "receipt-scan",
      ...(line.model ? { model: line.model } : {}), ...(line.upc ? { upc: line.upc } : {}), merchant: receipt.merchant, item: item.name,
      price: Math.max(0, line.totalCents) / 100, purchasedOn: receipt.purchaseDate,
      returnDays: protection.returnBy ? Math.max(0, daysBetween(receipt.purchaseDate, protection.returnBy)) : 0,
      warrantyMonths: 0, protection,
    };
  });
}
