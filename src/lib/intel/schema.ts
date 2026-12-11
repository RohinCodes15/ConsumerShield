import { z } from "zod";

/** Money is integer cents everywhere in the intelligence pipeline to avoid float drift. */
const cents = z.number().int().min(-10_000_000).max(10_000_000);
const isoDate = z.iso.date();

export const ReceiptItemSchema = z.object({
  name: z.string().min(1).max(120),
  quantity: z.number().int().min(1).max(999),
  /** Line total after quantity, before receipt-level discounts. */
  totalCents: cents,
  unitCents: cents.optional(),
  upc: z.string().regex(/^\d{12,14}$/).optional(),
  model: z.string().max(40).optional(),
});
export type ReceiptItem = z.infer<typeof ReceiptItemSchema>;

export const ExtractorSchema = z.enum(["local-ocr", "pdf-text", "claude-vision", "manual"]);
export type Extractor = z.infer<typeof ExtractorSchema>;

export const IssueSchema = z.object({
  code: z.enum([
    "review-required", "missing-merchant", "missing-date", "missing-total", "no-items", "date-ambiguous", "date-future",
    "sum-mismatch", "total-mismatch", "low-confidence", "possible-duplicate", "low-ocr-confidence",
  ]),
  severity: z.enum(["info", "warning", "error"]),
  message: z.string().max(300),
});
export type Issue = z.infer<typeof IssueSchema>;

export const ReceiptDraftSchema = z.object({
  merchant: z.string().max(80).nullable(),
  purchaseDate: isoDate.nullable(),
  items: z.array(ReceiptItemSchema).max(60),
  subtotalCents: cents.nullable(),
  taxCents: cents.nullable(),
  discountCents: cents.nullable(),
  totalCents: cents.nullable(),
  /** Return window printed on the receipt itself, when the text states one. */
  printedReturnDays: z.number().int().min(1).max(365).nullable(),
  /** 0..1 per field, from the extractor and the checks. */
  confidence: z.object({
    merchant: z.number().min(0).max(1),
    purchaseDate: z.number().min(0).max(1),
    items: z.number().min(0).max(1),
    totals: z.number().min(0).max(1),
    overall: z.number().min(0).max(1),
  }),
  issues: z.array(IssueSchema).max(20),
  extractor: ExtractorSchema,
});
export type ReceiptDraft = z.infer<typeof ReceiptDraftSchema>;

/** What the user confirmed. Same shape, but merchant and date are required. */
export const VerifiedReceiptSchema = ReceiptDraftSchema.extend({
  merchant: z.string().min(1).max(80),
  purchaseDate: isoDate,
  items: z.array(ReceiptItemSchema).min(1).max(60),
});
export type VerifiedReceipt = z.infer<typeof VerifiedReceiptSchema>;

export type ApiErrorCode =
  | "invalid-upload" | "too-large" | "unsupported-type" | "scanned-pdf" | "extraction-failed"
  | "rate-limited" | "timeout" | "bad-request" | "internal";

export interface ApiError { readonly ok: false; readonly code: ApiErrorCode; readonly message: string }
export interface ApiOk<T> { readonly ok: true; readonly data: T }
export type ApiResult<T> = ApiOk<T> | ApiError;
