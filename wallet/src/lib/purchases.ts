import type { Category } from "./categories";
import type { RecallMatch } from "./recalls";

export type ClaimReason = "recall" | "return";

export interface Item {
  id: string;
  name: string;
  price: number | null;
}

export interface Claim {
  itemId: string;
  reason: ClaimReason;
  startedOn: string;
  sent: boolean;
}

/** Tracks getting money back for a medical or dental bill (insurance, HSA or FSA). */
export interface Reimbursement {
  status: "to-submit" | "submitted" | "paid";
  /** Amount you expect back, or got back. */
  amount: number | null;
  updatedOn: string;
}

export interface Purchase {
  id: string;
  merchant: string;
  purchasedOn: string; // YYYY-MM-DD
  category: Category;
  total: number | null;
  items: Item[];
  /** Days the store allows returns. 0 means no returns. */
  returnDays: number;
  /** Recall matches per item id, from the last check. */
  recalls: Record<string, RecallMatch[]>;
  /** When recalls were last checked, or null if never. */
  checkedOn: string | null;
  claim?: Claim;
  fuel?: { gallons: number; pricePerGallon: number | null } | null;
  insurancePaid?: number | null;
  reimbursement?: Reimbursement;
  note?: string;
  /** True for the made-up example history, so it can be told apart and removed. */
  example?: boolean;
}

export const DEFAULT_RETURN_DAYS = 30;

/** What the receipt cost: the printed total, or the sum of its items. */
export function spent(p: Purchase): number {
  if (p.total !== null) return p.total;
  return p.items.reduce((sum, i) => sum + (i.price ?? 0), 0);
}
