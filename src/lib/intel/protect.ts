import { evaluateReturn, evaluateWarranty, type ReturnResult, type WarrantyResult } from "./policy";
import { lookupRecalls, type RecallDeps, type RecallLookup } from "./recalls";
import type { VerifiedReceipt } from "./schema";

const MAX_ITEMS_CHECKED = 12;

export interface ItemProtection {
  readonly name: string;
  readonly recall: RecallLookup;
  readonly warranty: WarrantyResult;
  readonly returns?: ReturnResult;
}

export interface ProtectionResult {
  readonly merchant: string;
  readonly purchaseDate: string;
  readonly returns: ReturnResult;
  readonly items: readonly ItemProtection[];
  readonly notChecked: number;
  readonly generatedOn: string;
}

/** Receipt (confirmed by the user) in, protection out. Recall lookups run in parallel and fail independently. */
export async function evaluateProtection(receipt: VerifiedReceipt, today: string, deps: RecallDeps = {}): Promise<ProtectionResult> {
  const lookupDeps = { ...deps, signal: deps.signal ?? AbortSignal.timeout(25_000) };
  const checked = receipt.items.slice(0, MAX_ITEMS_CHECKED);
  const items: ItemProtection[] = [];
  for (let start = 0; start < checked.length; start += 3) {
  items.push(...await Promise.all(checked.slice(start, start + 3).map(async (item): Promise<ItemProtection> => ({
    name: item.name,
    recall: await lookupRecalls(item, lookupDeps),
    returns: evaluateReturn({ merchant: receipt.merchant, purchaseDate: receipt.purchaseDate, itemNames: [item.name], printedReturnDays: receipt.printedReturnDays }, today),
    warranty: evaluateWarranty({ itemName: item.name, purchaseDate: receipt.purchaseDate }, today),
  }))));
  }
  return {
    merchant: receipt.merchant, purchaseDate: receipt.purchaseDate,
    returns: evaluateReturn({ merchant: receipt.merchant, purchaseDate: receipt.purchaseDate, itemNames: receipt.items.map((i) => i.name), printedReturnDays: receipt.printedReturnDays }, today),
    items, notChecked: Math.max(0, receipt.items.length - checked.length), generatedOn: today,
  };
}
