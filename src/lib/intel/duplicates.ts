import type { ReceiptDraft } from "./schema";
import type { Purchase } from "../purchases";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Cents of a saved purchase, for comparison with a receipt line. */
const toCents = (dollars: number) => Math.round(dollars * 100);

/**
 * A saved purchase looks like a duplicate when the store and date match and an item name
 * matches with the same price. The check runs in the browser against local data only.
 */
export function findDuplicates(draft: Pick<ReceiptDraft, "merchant" | "purchaseDate" | "items">, saved: readonly Purchase[]): Purchase[] {
  if (!draft.merchant || !draft.purchaseDate) return [];
  const merchant = norm(draft.merchant);
  return saved.filter((p) =>
    norm(p.merchant) === merchant &&
    p.purchasedOn === draft.purchaseDate &&
    draft.items.some((it) => norm(it.name) === norm(p.item) && it.totalCents === toCents(p.price)),
  );
}
