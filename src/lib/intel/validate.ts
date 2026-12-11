import type { Extractor, Issue, ReceiptDraft } from "./schema";
import type { ParsedReceipt } from "./parse";

export const MONEY_TOLERANCE_CENTS = 2;

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export interface ValidationInput {
  readonly parsed: ParsedReceipt;
  readonly extractor: Extractor;
  /** Mean OCR word confidence 0..100 when the extractor reports one. */
  readonly ocrConfidence?: number;
  readonly today: string;
}

/** Check receipt arithmetic and completeness, and turn parser evidence into per-field confidence. */
export function buildDraft({ parsed, extractor, ocrConfidence, today }: ValidationInput): ReceiptDraft {
  const issues: Issue[] = [];
  const sumItems = parsed.items.reduce((acc, it) => acc + it.totalCents, 0);

  if (!parsed.merchant) issues.push({ code: "missing-merchant", severity: "warning", message: "We could not read the store name. Type it in." });
  if (!parsed.purchaseDate) issues.push({ code: "missing-date", severity: "error", message: "We could not read the purchase date. Return and warranty dates need it." });
  else if (parsed.purchaseDate > today) issues.push({ code: "date-future", severity: "warning", message: "This date is in the future. Check the day and month." });
  if (extractor !== "manual") issues.push({ code: "review-required", severity: "info", message: "Automatic extraction can misread names, dates and quantities even when totals balance. Confirm every field against your receipt." });
  if (parsed.dateAmbiguous) issues.push({ code: "date-ambiguous", severity: "info", message: "The date could be read as month/day or day/month. We assumed month first." });
  if (parsed.items.length === 0) issues.push({ code: "no-items", severity: "error", message: "No purchased items were found. Add them by hand." });
  if (parsed.totalCents === null) issues.push({ code: "missing-total", severity: "warning", message: "We could not read the total." });

  let totalsConfidence = parsed.totalCents === null ? 0.2 : 0.85;
  if (parsed.items.length > 0 && parsed.subtotalCents !== null && Math.abs(sumItems - parsed.subtotalCents) > MONEY_TOLERANCE_CENTS) {
    issues.push({ code: "sum-mismatch", severity: "warning", message: `Items add up to ${(sumItems / 100).toFixed(2)} but the subtotal says ${(parsed.subtotalCents / 100).toFixed(2)}. A line may be missing or misread.` });
    totalsConfidence = Math.min(totalsConfidence, 0.4);
  }
  if (parsed.totalCents !== null) {
    const base = parsed.subtotalCents ?? sumItems;
    const tax = parsed.taxCents ?? 0;
    const discount = parsed.discountCents ?? 0;
    // Stores differ on whether the printed subtotal is before or after a coupon, so accept either.
    const candidates = discount > 0 ? [base + tax, base - discount + tax] : [base + tax];
    const expected = candidates[candidates.length - 1];
    if (parsed.items.length > 0 && !candidates.some((c) => Math.abs(c - parsed.totalCents!) <= MONEY_TOLERANCE_CENTS)) {
      issues.push({ code: "total-mismatch", severity: "warning", message: `Subtotal, discounts and tax come to ${(expected / 100).toFixed(2)} but the total says ${(parsed.totalCents / 100).toFixed(2)}.` });
      totalsConfidence = Math.min(totalsConfidence, 0.4);
    } else if (parsed.items.length > 0) totalsConfidence = Math.max(totalsConfidence, 0.95);
  }

  if (ocrConfidence !== undefined && ocrConfidence < 75) {
    issues.push({ code: "low-ocr-confidence", severity: "warning", message: "The photo was hard to read. Check every field before continuing." });
  }

  const ocrFactor = ocrConfidence === undefined ? 1 : clamp(ocrConfidence / 100 + 0.2);
  const confidence = {
    merchant: clamp(parsed.merchantConfidence * ocrFactor),
    purchaseDate: clamp(parsed.dateConfidence * ocrFactor),
    items: parsed.items.length === 0 ? 0 : clamp((0.55 + 0.4 * Math.min(1, parsed.items.length / 3)) * ocrFactor),
    totals: clamp(totalsConfidence * ocrFactor),
    overall: 0,
  };
  confidence.overall = clamp(confidence.merchant * 0.2 + confidence.purchaseDate * 0.3 + confidence.items * 0.3 + confidence.totals * 0.2);
  if (confidence.overall < 0.5) issues.push({ code: "low-confidence", severity: "warning", message: "Confidence is low. Review each field." });

  return {
    merchant: parsed.merchant, purchaseDate: parsed.purchaseDate, items: parsed.items,
    subtotalCents: parsed.subtotalCents, taxCents: parsed.taxCents, discountCents: parsed.discountCents, totalCents: parsed.totalCents,
    printedReturnDays: parsed.printedReturnDays, confidence, issues, extractor,
  };
}

/** Re-check arithmetic after the user edits (no OCR evidence involved). */
export function arithmeticIssues(d: Pick<ReceiptDraft, "items" | "subtotalCents" | "taxCents" | "discountCents" | "totalCents">): Issue[] {
  return buildDraft({
    parsed: { merchant: "x", merchantConfidence: 1, purchaseDate: "2000-01-01", dateConfidence: 1, dateAmbiguous: false, printedReturnDays: null, ...d },
    extractor: "manual", today: "9999-12-31",
  }).issues.filter((i) => i.code === "sum-mismatch" || i.code === "total-mismatch");
}
