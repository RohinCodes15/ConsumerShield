import { buildDraft } from "./validate";
import { parseReceiptText } from "./parse";
import { recognize } from "./ocr";
import { extractWithClaude } from "./vision";
import { MAX_PDF_PAGES, validateUpload, type UploadKind } from "./upload";
import { ReceiptDraftSchema, type ApiResult, type ReceiptDraft } from "./schema";

const MIN_PDF_TEXT_CHARS = 30;

export interface ExtractOptions {
  readonly today: string;
  /** User ticked the consent box for hosted AI on this upload. */
  readonly useVision: boolean;
  readonly visionKey?: string;
  readonly fetchImpl?: typeof fetch;
}

async function pdfText(bytes: Uint8Array): Promise<string | "too-many-pages"> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const doc = await getDocumentProxy(new Uint8Array(bytes));
  try {
  if (doc.numPages > MAX_PDF_PAGES) return "too-many-pages";
  const { text } = await extractText(doc, { mergePages: true });
  return text;
  } finally { await doc.loadingTask.destroy(); }
}

/** Bytes in, reviewable draft out. Nothing is stored, and receipt text is never logged. */
export async function extractReceipt(bytes: Uint8Array, opts: ExtractOptions): Promise<ApiResult<{ draft: ReceiptDraft }>> {
  const checked = validateUpload(bytes);
  if (!checked.ok) return checked;
  const kind: UploadKind = checked.kind;

  try {
    const pdfContent = kind === "pdf" ? await pdfText(bytes) : null;
    if (pdfContent === "too-many-pages") return { ok: false, code: "invalid-upload", message: `PDFs longer than ${MAX_PDF_PAGES} pages are not supported. Upload just the receipt page.` };
    if (opts.useVision && opts.visionKey) {
      const parsed = await extractWithClaude(bytes, kind, { apiKey: opts.visionKey, fetchImpl: opts.fetchImpl });
      return { ok: true, data: { draft: ReceiptDraftSchema.parse(buildDraft({ parsed, extractor: "claude-vision", today: opts.today })) } };
    }

    if (pdfContent !== null) {

      if (pdfContent.replace(/\s/g, "").length < MIN_PDF_TEXT_CHARS) {
        return { ok: false, code: "scanned-pdf", message: "This PDF is a picture of a receipt with no text in it. Upload it as a JPG or PNG photo instead." };
      }
      return { ok: true, data: { draft: ReceiptDraftSchema.parse(buildDraft({ parsed: parseReceiptText(pdfContent), extractor: "pdf-text", today: opts.today })) } };
    }

    const { text, confidence } = await recognize(bytes);
    if (text.replace(/\s/g, "").length < 10) {
      return { ok: false, code: "extraction-failed", message: "No text was found in the image. Use a sharper, well-lit photo of the whole receipt, or enter the details by hand." };
    }
    return { ok: true, data: { draft: ReceiptDraftSchema.parse(buildDraft({ parsed: parseReceiptText(text), extractor: "local-ocr", ocrConfidence: confidence, today: opts.today })) } };
  } catch (e) {
    if (e instanceof Error && e.message === "ocr-busy") return { ok: false, code: "rate-limited", message: "Receipt processing is busy. Try again shortly." };
    const timedOut = e instanceof Error && (e.message === "ocr-timeout" || e.name === "TimeoutError");
    return timedOut
      ? { ok: false, code: "timeout", message: "Reading the receipt took too long. Try a smaller photo." }
      : { ok: false, code: "extraction-failed", message: "We could not read this file. Try a clearer photo, or enter the details by hand." };
  }
}
