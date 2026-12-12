import { buildDraft } from "./validate";
import { parseReceiptText } from "./parse";
import { recognize } from "./ocr";
import { PREPROCESS_PASSES, prepareImage, preprocess } from "./preprocess";
import { MAX_PDF_PAGES, validateUpload, type UploadKind } from "./upload";
import { ReceiptDraftSchema, type ApiResult, type ReceiptDraft } from "./schema";

import { pdfText } from "./pdf";
import { abortable, EXTRACTION_TIMEOUT_MS } from "./deadline";

const MIN_PDF_TEXT_CHARS = 30;
let activeExtractions = 0;

export interface ExtractOptions {
  readonly today: string;
  readonly signal?: AbortSignal;
}

const MIN_OCR_CHARS = 10;
const ERROR_PENALTY = 0.2;
const WARNING_PENALTY = 0.1;

/** Higher is better: parser confidence minus a penalty for every error or warning the checks raised. */
export function draftQuality(draft: ReceiptDraft): number {
  const errors = draft.issues.filter((i) => i.severity === "error").length;
  const warnings = draft.issues.filter((i) => i.severity === "warning").length;
  return draft.confidence.overall - ERROR_PENALTY * errors - WARNING_PENALTY * warnings;
}

const isClean = (draft: ReceiptDraft): boolean => !draft.issues.some((i) => i.severity !== "info");

async function readPass(image: Uint8Array, today: string, signal: AbortSignal): Promise<ReceiptDraft | null> {
  const { text, confidence } = await recognize(image, signal);
  if (text.replace(/\s/g, "").length < MIN_OCR_CHARS) return null;
  return buildDraft({ parsed: parseReceiptText(text), extractor: "local-ocr", ocrConfidence: confidence, today });
}

/**
 * Adaptive local OCR: read the upload as is, and only when the checks still raise errors or warnings try the
 * preprocessed passes. The draft the checks like best wins; a preprocessing failure just skips that pass.
 */
async function readImage(bytes: Uint8Array, today: string, signal: AbortSignal): Promise<ReceiptDraft | null> {
  let best = await readPass(await prepareImage(bytes, signal), today, signal);
  if (best && isClean(best)) return best;
  for (const pass of PREPROCESS_PASSES) {
    let candidate: ReceiptDraft | null;
    try { candidate = await readPass(await preprocess(bytes, pass, signal), today, signal); }
    catch (e) { signal.throwIfAborted(); if (e instanceof Error && /^ocr-/.test(e.message)) throw e; continue; }
    if (candidate && (!best || draftQuality(candidate) > draftQuality(best))) best = candidate;
    if (best && isClean(best)) break;
  }
  return best;
}

/** Bytes in, reviewable draft out. Nothing is stored, and receipt text is never logged. */
export async function extractReceipt(bytes: Uint8Array, opts: ExtractOptions): Promise<ApiResult<{ draft: ReceiptDraft }>> {
  const checked = validateUpload(bytes);
  if (!checked.ok) return checked;
  const kind: UploadKind = checked.kind;
  if (activeExtractions >= 2) return { ok: false, code: "rate-limited", message: "Receipt processing is busy. Try again shortly." };
  activeExtractions++;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("Extraction deadline exceeded", "TimeoutError")), EXTRACTION_TIMEOUT_MS);
  const signal = opts.signal ? AbortSignal.any([controller.signal, opts.signal]) : controller.signal;
  try {
    signal.throwIfAborted();
    const pdfContent = kind === "pdf" ? await pdfText(bytes, signal) : null;
    if (pdfContent === "too-many-pages") return { ok: false, code: "invalid-upload", message: `PDFs longer than ${MAX_PDF_PAGES} pages are not supported. Upload just the receipt page.` };

    if (pdfContent !== null) {

      if (pdfContent.replace(/\s/g, "").length < MIN_PDF_TEXT_CHARS) {
        return { ok: false, code: "scanned-pdf", message: "This PDF is a picture of a receipt with no text in it. Upload it as a JPG or PNG photo instead." };
      }
      return { ok: true, data: { draft: ReceiptDraftSchema.parse(buildDraft({ parsed: parseReceiptText(pdfContent), extractor: "pdf-text", today: opts.today })) } };
    }

    const draft = await abortable(readImage(bytes, opts.today, signal), signal);
    if (!draft) {
      return { ok: false, code: "extraction-failed", message: "No text was found in the image. Use a sharper, well-lit photo of the whole receipt, or enter the details by hand." };
    }
    return { ok: true, data: { draft: ReceiptDraftSchema.parse(draft) } };
  } catch (e) {
    if (e instanceof Error && e.message === "ocr-busy") return { ok: false, code: "rate-limited", message: "Receipt processing is busy. Try again shortly." };
    const timedOut = e instanceof Error && (e.message === "ocr-timeout" || e.name === "TimeoutError");
    return timedOut
      ? { ok: false, code: "timeout", message: "Reading the receipt took too long. Try a smaller photo." }
      : { ok: false, code: "extraction-failed", message: "We could not read this file. Try a clearer photo, or enter the details by hand." };
  } finally { clearTimeout(timer); activeExtractions--; }
}
