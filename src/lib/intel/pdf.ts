import { Worker } from "node:worker_threads";
import { createRequire } from "node:module";
import { MAX_PDF_PAGES } from "./upload";

export const MAX_PDF_TEXT_CHARS = 100_000;
export const PDF_TIMEOUT_MS = 10_000;
let active = false;

// A separate isolate makes parser CPU stalls terminable; no PDF actions or external assets are enabled.
const source = `
const { parentPort, workerData } = require("node:worker_threads");
const { pathToFileURL } = require("node:url");
(async () => {
  const { getDocumentProxy } = await import(pathToFileURL(workerData.modulePath).href);
  const doc = await getDocumentProxy(workerData.bytes, {
    isEvalSupported: false, useSystemFonts: false, disableFontFace: true,
    stopAtErrors: true, maxImageSize: 0, useWorkerFetch: false,
  });
  try {
    if (doc.numPages > workerData.maxPages) return parentPort.postMessage({ text: "too-many-pages" });
    let text = "";
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (typeof item.str !== "string") continue;
        if (text.length + item.str.length + 1 > workerData.maxChars) throw new Error("pdf-text-limit");
        text += item.str + (item.hasEOL ? "\\n" : " ");
      }
      page.cleanup();
    }
    parentPort.postMessage({ text });
  } finally { await doc.loadingTask.destroy(); }
})().catch(() => parentPort.postMessage({ error: "invalid-pdf" }));
`;

/** One PDF at a time; cap parser heap, text size, pages and wall time, including startup. */
export async function pdfText(bytes: Uint8Array, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  if (active) throw new Error("ocr-busy");
  active = true;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    worker = new Worker(source, {
      eval: true,
      workerData: { bytes, modulePath: createRequire(process.cwd() + "/package.json").resolve("unpdf"), maxPages: MAX_PDF_PAGES, maxChars: MAX_PDF_TEXT_CHARS },
      resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
    });
    return await new Promise<string>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      timer = setTimeout(() => reject(new DOMException("PDF deadline exceeded", "TimeoutError")), PDF_TIMEOUT_MS);
      worker!.once("message", (result: { text?: string; error?: string }) => {
        if (typeof result.text !== "string" || result.text.length > MAX_PDF_TEXT_CHARS) reject(new Error("invalid-pdf"));
        else resolve(result.text);
      });
      worker!.once("error", reject);
      worker!.once("exit", () => reject(new Error("pdf-worker-exit")));
      if (signal.aborted) abort();
    });
  } finally {
    clearTimeout(timer);
    if (abort) signal.removeEventListener("abort", abort);
    // Keep admission closed until termination actually completes.
    try { await worker?.terminate(); } finally { active = false; }
  }
}
