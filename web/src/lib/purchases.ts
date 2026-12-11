import { addDays } from "./dates";

export type ClaimReason = "return" | "warranty" | "recall" | "price-adjustment";

export interface Claim {
  reason: ClaimReason;
  startedOn: string;
  sent: boolean;
}

export interface Purchase {
  id: string;
  item: string;
  merchant: string;
  price: number;
  purchasedOn: string;
  /** Days the store allows returns. 0 means no returns. */
  returnDays: number;
  /** Warranty length in months. 0 means none. */
  warrantyMonths: number;
  /** How much lower the price is now, if it dropped. */
  priceDrop?: number;
  source: "demo" | "sample-scan" | "uploaded-demo";
  claim?: Claim;
}

export interface SampleReceipt {
  merchant: string;
  item: string;
  price: number;
  lines: { name: string; amount: number }[];
  returnDays: number;
  warrantyMonths: number;
}

// Made-up receipts for the scan demo. None of these stores or products are real.
export const SAMPLE_RECEIPTS: SampleReceipt[] = [
  {
    merchant: "DemoMart",
    item: "Warmly Space Heater",
    price: 64.99,
    lines: [
      { name: "Warmly Space Heater", amount: 59.99 },
      { name: "Sales tax", amount: 5.0 },
      { name: "Store pickup", amount: 0 },
    ],
    returnDays: 30,
    warrantyMonths: 12,
  },
  {
    merchant: "Hearth & Co.",
    item: "Cascade Kettle",
    price: 48.6,
    lines: [
      { name: "Cascade Kettle", amount: 44.9 },
      { name: "Sales tax", amount: 3.7 },
      { name: "Gift wrap", amount: 0 },
    ],
    returnDays: 21,
    warrantyMonths: 24,
  },
  {
    merchant: "Summit Supply",
    item: "Ridge Trail Shoes",
    price: 129.0,
    lines: [
      { name: "Ridge Trail Shoes", amount: 119.0 },
      { name: "Sales tax", amount: 10.0 },
      { name: "Shipping", amount: 0 },
    ],
    returnDays: 45,
    warrantyMonths: 6,
  },
];

export function purchaseFromSample(sample: SampleReceipt, today: string, id: string, source: Purchase["source"]): Purchase {
  return {
    id,
    item: sample.item,
    merchant: sample.merchant,
    price: sample.price,
    purchasedOn: today,
    returnDays: sample.returnDays,
    warrantyMonths: sample.warrantyMonths,
    source,
  };
}

/** Starter data. Dates are relative to today so the demo always has something to show. */
export function demoPurchases(today: string): Purchase[] {
  const ago = (days: number) => addDays(today, -days);
  return [
    { id: "demo-heater", item: "Warmly Space Heater", merchant: "DemoMart", price: 64.99, purchasedOn: ago(24), returnDays: 30, warrantyMonths: 12, source: "demo" },
    { id: "demo-headphones", item: "Northline Wireless Headphones", merchant: "DemoMart", price: 149.0, purchasedOn: ago(80), returnDays: 30, warrantyMonths: 12, source: "demo" },
    { id: "demo-tent", item: "Trailhead 4-Person Tent", merchant: "Summit Supply", price: 219.0, purchasedOn: ago(12), returnDays: 60, warrantyMonths: 24, priceDrop: 40, source: "demo" },
    { id: "demo-vacuum", item: "Orbit Robot Vacuum", merchant: "DemoMart", price: 289.0, purchasedOn: ago(352), returnDays: 30, warrantyMonths: 12, source: "demo" },
    { id: "demo-kettle", item: "Cascade Kettle", merchant: "Hearth & Co.", price: 48.6, purchasedOn: ago(9), returnDays: 21, warrantyMonths: 24, source: "demo" },
    { id: "demo-blanket", item: "Linen Throw Blanket", merchant: "Hearth & Co.", price: 72.0, purchasedOn: ago(40), returnDays: 0, warrantyMonths: 0, source: "demo" },
  ];
}
