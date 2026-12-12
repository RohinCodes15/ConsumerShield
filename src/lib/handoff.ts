import type { ClaimReason, Purchase } from "./purchases";

export interface SavedReceipt {
  readonly receiptId: string; readonly merchant: string; readonly count: number; readonly firstId: string;
  /** The first saved line that has claim guidance, so "Save and build a claim" opens something real. */
  readonly claimTarget: { readonly purchaseId: string; readonly reason: ClaimReason } | null;
}

export type Next = "claim" | "radar";

/** Where the scanner asked the dashboard to go after saving. Anything but the two known values is ignored. */
export const parseNext = (value: string | null): Next | null => (value === "claim" || value === "radar" ? value : null);

/** Ids are random UUIDs, so anything else in the URL is a hand-edit and is ignored. */
const RECEIPT_ID = /^[\w-]{1,64}$/;

/** What the scanner just saved, looked up from the `saved` URL value. Null unless it names a receipt on file. */
export function savedReceipt(purchases: readonly Purchase[], id: string | null): SavedReceipt | null {
  if (!id || !RECEIPT_ID.test(id)) return null;
  const lines = purchases.filter((p) => p.receiptId === id);
  if (lines.length === 0) return null;
  // A recall claim may rest on a possible match, so it is never opened for the user. Return and warranty claims are.
  const pick = lines.flatMap((p) => (p.protection?.claims ?? []).filter((c) => c.kind !== "recall").map((c) => ({ purchaseId: p.id, reason: c.kind })))[0];
  const claimTarget = pick ?? null;
  return { receiptId: id, merchant: lines[0].merchant, count: lines.length, firstId: lines[0].id, claimTarget };
}

export const hasDemoRows = (purchases: readonly Purchase[]): boolean => purchases.some((p) => p.source === "demo-seed");
