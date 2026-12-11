import { addDays } from "./dates";
import type { ClaimGuidance } from "./intel/claims";

export type ClaimReason = "return" | "warranty" | "recall" | "price-adjustment";
export type PurchaseSource = "demo-seed" | "sample-scan" | "uploaded-demo" | "receipt-scan";

export type ProtectionStatus = "verified" | "estimated" | "unknown" | "expired";

/** What the intelligence pipeline found for a real receipt line, saved with the purchase. */
export interface SavedProtection {
  readonly returnBy: string | null;
  readonly returnStatus: ProtectionStatus;
  readonly warrantyEnds: string | null;
  readonly warrantyStatus: ProtectionStatus;
  /** Official notices that matched. "listed" means the receipt's model appears in the notice; "possible" is a weaker, name-based match. */
  readonly recalls: readonly { readonly title: string; readonly url: string; readonly publishedOn: string; readonly level: "listed" | "possible" }[];
  readonly recallCheck: "ok" | "unavailable" | "skipped";
  /** Official-source claim guidance for this item. Absent on older saves; the claim sheet then asks for a re-check instead of showing demo templates. */
  readonly claims?: readonly ClaimGuidance[];
}

export interface ClaimStatus {
  readonly reason: ClaimReason;
  readonly startedOn: string;
  readonly sent: boolean;
}

export interface Purchase {
  readonly id: string;
  readonly merchant: string;
  readonly item: string;
  readonly price: number;
  readonly purchasedOn: string;
  readonly returnDays: number;
  readonly warrantyMonths: number;
  readonly source: PurchaseSource;
  /** Synthetic price drop observed after purchase; shown as a possibility, never a promise. */
  readonly priceDrop?: number;
  readonly claim?: ClaimStatus;
  /** Present only for purchases saved from a real receipt scan. */
  readonly protection?: SavedProtection;
}

export interface SampleReceipt {
  readonly merchant: string;
  readonly item: string;
  readonly price: number;
  readonly returnDays: number;
  readonly warrantyMonths: number;
  readonly daysAgo: number;
  readonly lines: readonly { readonly name: string; readonly amount: number }[];
}

/** Three made-up receipts. The scanner "reads" these; no real OCR runs in this demo. */
export const SAMPLE_RECEIPTS: readonly SampleReceipt[] = [
  {
    merchant: "DemoMart", item: "Warmly Space Heater", price: 64.99, returnDays: 30, warrantyMonths: 12, daysAgo: 24,
    lines: [{ name: "Warmly Space Heater", amount: 64.99 }, { name: "Extension cord", amount: 0 }],
  },
  {
    merchant: "Hearth & Co.", item: "Cascade Electric Kettle", price: 42, returnDays: 30, warrantyMonths: 12, daysAgo: 9,
    lines: [{ name: "Cascade Electric Kettle", amount: 42 }, { name: "Descaler sachet", amount: 0 }],
  },
  {
    merchant: "Summit Supply", item: "Ridge Trail Shoes", price: 110, returnDays: 30, warrantyMonths: 12, daysAgo: 20,
    lines: [{ name: "Ridge Trail Shoes", amount: 110 }, { name: "Spare laces", amount: 0 }],
  },
];

export function purchaseFromSample(sample: SampleReceipt, today: string, id: string, source: PurchaseSource): Purchase {
  return {
    id, source,
    merchant: sample.merchant, item: sample.item, price: sample.price,
    returnDays: sample.returnDays, warrantyMonths: sample.warrantyMonths,
    purchasedOn: addDays(today, -sample.daysAgo),
  };
}

/** Starter data so the dashboard is never empty. Every record is fictional. */
export function createSeedPurchases(today: string): Purchase[] {
  const seed = (id: string, merchant: string, item: string, price: number, daysAgo: number, returnDays: number, warrantyMonths: number, priceDrop?: number): Purchase => ({
    id, merchant, item, price, returnDays, warrantyMonths, priceDrop, source: "demo-seed", purchasedOn: addDays(today, -daysAgo),
  });
  return [
    seed("seed-1", "DemoMart", "Northline Wireless Headphones", 129, 11, 14, 12),
    seed("seed-2", "Hearth & Co.", "Brightside Air Fryer 5L", 89.99, 62, 30, 12),
    seed("seed-3", "Summit Supply", "Trailhead 4-Person Tent", 219, 20, 30, 24, 40),
    seed("seed-4", "DemoMart", "Orbit Robot Vacuum", 349, 340, 30, 12),
    seed("seed-5", "Summit Supply", "Everyday Backpack", 78, 5, 30, 24),
    seed("seed-6", "Hearth & Co.", "Linen Throw Blanket", 54, 100, 30, 0),
  ];
}
