import { ClaimGuidanceSchema } from "./intel/claims";
import type { ClaimReason, ClaimStatus, Purchase, PurchaseSource, SavedProtection } from "./purchases";

const REASONS: readonly ClaimReason[] = ["return", "warranty", "recall", "price-adjustment"];
const SOURCES: readonly PurchaseSource[] = ["demo-seed", "sample-scan", "uploaded-demo", "receipt-scan"];
const STATUSES = ["verified", "estimated", "unknown", "expired"];
const isIsoOrNull = (v: unknown) => v === null || (typeof v === "string" && ISO_DAY.test(v));
const isHttps = (v: unknown) => { try { return typeof v === "string" && new URL(v).protocol === "https:"; } catch { return false; } };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const MAX_SAVED_CLAIMS = 20;
const isClaimList = (v: unknown) => v === undefined || (Array.isArray(v) && v.length <= MAX_SAVED_CLAIMS && ClaimGuidanceSchema.array().safeParse(v).success);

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
    s.recalls.every((r) => typeof r.title === "string" && isHttps(r.url) && ISO_DAY.test(r.publishedOn) && (r.level === "listed" || r.level === "possible"))
  );
}

function isPurchase(v: unknown): v is Purchase {
  const p = v as Purchase;
  return (
    typeof p === "object" && p !== null &&
    typeof p.id === "string" && typeof p.merchant === "string" && typeof p.item === "string" &&
    Number.isFinite(p.price) && p.price >= 0 && ISO_DAY.test(p.purchasedOn) &&
    Number.isInteger(p.returnDays) && p.returnDays >= 0 && Number.isInteger(p.warrantyMonths) && p.warrantyMonths >= 0 &&
    SOURCES.includes(p.source) &&
    (p.priceDrop === undefined || Number.isFinite(p.priceDrop)) &&
    (p.claim === undefined || isClaim(p.claim)) &&
    (p.protection === undefined || isProtection(p.protection))
  );
}

/** Parses stored JSON. Returns null for anything missing, malformed or tampered with. */
export function parsePurchases(json: string | null): Purchase[] | null {
  if (!json) return null;
  try {
    const data: unknown = JSON.parse(json);
    return Array.isArray(data) && data.every(isPurchase) ? data : null;
  } catch {
    return null;
  }
}

export const withPurchase = (list: readonly Purchase[], p: Purchase): Purchase[] => [p, ...list];

export const withoutPurchase = (list: readonly Purchase[], id: string): Purchase[] => list.filter((p) => p.id !== id);

export const withClaim = (list: readonly Purchase[], id: string, claim: ClaimStatus): Purchase[] =>
  list.map((p) => (p.id === id ? { ...p, claim } : p));
