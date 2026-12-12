import type { Purchase } from "./purchases";

export interface SavedReceipt { readonly receiptId: string; readonly merchant: string; readonly count: number; readonly firstId: string }

/** Ids are random UUIDs, so anything else in the URL is a hand-edit and is ignored. */
const RECEIPT_ID = /^[\w-]{1,64}$/;

/** What the scanner just saved, looked up from the `saved` URL value. Null unless it names a receipt on file. */
export function savedReceipt(purchases: readonly Purchase[], id: string | null): SavedReceipt | null {
  if (!id || !RECEIPT_ID.test(id)) return null;
  const lines = purchases.filter((p) => p.receiptId === id);
  return lines.length === 0 ? null : { receiptId: id, merchant: lines[0].merchant, count: lines.length, firstId: lines[0].id };
}

export const hasDemoRows = (purchases: readonly Purchase[]): boolean => purchases.some((p) => p.source === "demo-seed");
