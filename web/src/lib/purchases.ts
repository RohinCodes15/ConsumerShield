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

export interface Purchase {
  id: string;
  merchant: string;
  purchasedOn: string; // YYYY-MM-DD
  total: number | null;
  items: Item[];
  /** Days the store allows returns. 0 means no returns. */
  returnDays: number;
  /** Recall matches per item id, from the last check. */
  recalls: Record<string, RecallMatch[]>;
  /** When recalls were last checked, or null if never. */
  checkedOn: string | null;
  claim?: Claim;
}

export const DEFAULT_RETURN_DAYS = 30;
