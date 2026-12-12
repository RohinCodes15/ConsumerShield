import { SavedClaimSchema } from "./intel/claims";
import { SAVED_LIMITS, type ClaimReason, type ClaimStatus, type Purchase, type PurchaseSource, type SavedProtection } from "./purchases";

const REASONS: readonly ClaimReason[] = ["return", "warranty", "recall", "price-adjustment"];
const SOURCES: readonly PurchaseSource[] = ["demo-seed", "sample-scan", "uploaded-demo", "receipt-scan"];
const STATUSES = ["verified", "estimated", "unknown", "expired"];
const isIsoOrNull = (v: unknown) => v === null || (typeof v === "string" && ISO_DAY.test(v));
const isHttps = (v: unknown) => { try { return typeof v === "string" && new URL(v).protocol === "https:"; } catch { return false; } };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const MAX_SAVED_CLAIMS = 20;
const isClaimList = (v: unknown) => v === undefined || (Array.isArray(v) && v.length <= MAX_SAVED_CLAIMS && SavedClaimSchema.array().safeParse(v).success);

const isText = (v: unknown, max: number) => typeof v === "string" && v.length <= max;
const isOptional = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || ok(v);
const isTextList = (v: unknown) => Array.isArray(v) && v.length <= SAVED_LIMITS.caveats && v.every((t) => isText(t, SAVED_LIMITS.caveat));
const isSavedSource = (v: unknown) => {
  const s = v as { url?: unknown; verification?: unknown; retrievedOn?: unknown; effectiveOn?: unknown; quote?: unknown };
  return typeof s === "object" && s !== null && isHttps(s.url) && isOptional(s.verification, (x) => x === "verified" || x === "reported") && typeof s.retrievedOn === "string" && ISO_DAY.test(s.retrievedOn) &&
    isIsoOrNull(s.effectiveOn) && (s.quote === null || isText(s.quote, SAVED_LIMITS.quote));
};

const isClaim = (v: unknown): v is ClaimStatus => {
  const c = v as ClaimStatus;
  return typeof c === "object" && c !== null && REASONS.includes(c.reason) && ISO_DAY.test(c.startedOn) && typeof c.sent === "boolean";
};

function isProtection(v: unknown): boolean {
  const s = v as SavedProtection;
  return (
    typeof s === "object" && s !== null && isIsoOrNull(s.returnBy) && isIsoOrNull(s.warrantyEnds) &&
    STATUSES.includes(s.returnStatus) && STATUSES.includes(s.warrantyStatus) && ["ok", "unavailable", "skipped"].includes(s.recallCheck) &&
    isClaimList(s.claims) && Array.isArray(s.recalls) && s.recalls.length <= 10 &&
    s.recalls.every((r) => typeof r.title === "string" && isHttps(r.url) && ISO_DAY.test(r.publishedOn) && (r.level === "listed" || r.level === "possible") &&
      isOptional(r.source, (x) => x === "cpsc" || x === "fda") && isOptional(r.noticeId, (x) => isText(x, SAVED_LIMITS.id)) &&
      isOptional(r.hazard, (x) => isText(x, SAVED_LIMITS.caveat)) && isOptional(r.remedy, (x) => isText(x, SAVED_LIMITS.caveat)) && isOptional(r.evidence, isTextList)) &&
    isOptional(s.recallCheckedOn, (x) => isIsoOrNull(x) && x !== null) && isOptional(s.generatedOn, (x) => isIsoOrNull(x) && x !== null) &&
    isOptional(s.recallPartial, (x) => typeof x === "boolean") &&
    isOptional(s.recallSources, (x) => Array.isArray(x) && x.length <= 2 && x.every((v) => v === "CPSC" || v === "FDA food")) &&
    isOptional(s.returnBasis, (x) => isText(x, SAVED_LIMITS.basis)) && isOptional(s.warrantyBasis, (x) => isText(x, SAVED_LIMITS.basis)) &&
    isOptional(s.returnCaveats, isTextList) && isOptional(s.warrantyCaveats, isTextList) &&
    isOptional(s.returnSource, isSavedSource) && isOptional(s.warrantySource, isSavedSource)
  );
}

function isPurchase(v: unknown): v is Purchase {
  const p = v as Purchase;
  return (
    typeof p === "object" && p !== null &&
    typeof p.id === "string" && isOptional(p.receiptId, (x) => isText(x, SAVED_LIMITS.id)) && isOptional(p.lineKey, (x) => isText(x, SAVED_LIMITS.id + 10)) &&
    isOptional(p.model, (x) => isText(x, 40)) && isOptional(p.upc, (x) => typeof x === "string" && /^\d{12,14}$/.test(x)) &&
    typeof p.merchant === "string" && typeof p.item === "string" &&
    Number.isFinite(p.price) && p.price >= 0 && ISO_DAY.test(p.purchasedOn) &&
    Number.isInteger(p.returnDays) && p.returnDays >= 0 && Number.isInteger(p.warrantyMonths) && p.warrantyMonths >= 0 &&
    SOURCES.includes(p.source) &&
    (p.priceDrop === undefined || Number.isFinite(p.priceDrop)) &&
    (p.claim === undefined || isClaim(p.claim)) &&
    (p.protection === undefined || isProtection(p.protection))
  );
}

/**
 * Validates one stored row and returns it without any claim message. Older saves kept the message; it is dropped here,
 * because the text is rebuilt from saved facts when needed and never has to live in storage. Null when the row is invalid.
 */
export function normalizePurchase(raw: unknown): Purchase | null {
  let row = raw;
  const protection = (raw as Purchase | null)?.protection;
  if (protection && Array.isArray(protection.claims)) {
    const claims = SavedClaimSchema.array().safeParse(protection.claims);
    if (claims.success) row = { ...(raw as Purchase), protection: { ...protection, claims: claims.data } };
  }
  return isPurchase(row) ? row : null;
}

/** Parses a stored v1-style JSON array. Returns null unless every row is valid. */
export function parsePurchases(json: string | null): Purchase[] | null {
  if (!json) return null;
  try {
    const data: unknown = JSON.parse(json);
    if (!Array.isArray(data)) return null;
    const rows = data.map(normalizePurchase);
    return rows.every((p) => p !== null) ? (rows as Purchase[]) : null;
  } catch {
    return null;
  }
}

/** Starter, sample and demo-upload rows are fictional. Only rows from a real receipt scan are the user's own. */
export const isDemoPurchase = (p: Purchase): boolean => p.source !== "receipt-scan";

/** "Reset demo": fresh demo rows, and every real scanned purchase left exactly as it was. */
export const withDemoReset = (list: readonly Purchase[], seeds: readonly Purchase[]): Purchase[] => [...list.filter((p) => !isDemoPurchase(p)), ...seeds];

export const withPurchase = (list: readonly Purchase[], p: Purchase): Purchase[] => [p, ...list];

export const withoutPurchase = (list: readonly Purchase[], id: string): Purchase[] => list.filter((p) => p.id !== id);

export const withProtection = (list: readonly Purchase[], id: string, protection: SavedProtection): Purchase[] =>
  list.map((p) => (p.id === id ? { ...p, protection } : p));

export const withClaim = (list: readonly Purchase[], id: string, claim: ClaimStatus): Purchase[] =>
  list.map((p) => (p.id === id ? { ...p, claim } : p));
