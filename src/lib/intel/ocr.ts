import path from "node:path";
import os from "node:os";
import type { Worker } from "tesseract.js";

const OCR_TIMEOUT_MS = 30_000;

let workerPromise: Promise<Worker> | null = null;
let pending = 0;
const MAX_PENDING = 4;
let queue: Promise<unknown> = Promise.resolve();

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      return createWorker("eng", 1, {
        // Language data ships in node_modules, so no download happens at request time.
        langPath: path.join(process.cwd(), "node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
        cachePath: path.join(os.tmpdir(), "consumershield-tess"),
      });
    })().catch((e) => { workerPromise = null; throw e; });
  }
  return workerPromise;
}

function resetWorker(): void {
  const p = workerPromise;
  workerPromise = null;
  if (p) void p.then((worker) => worker.terminate()).catch(() => undefined);
}

export interface OcrResult { readonly text: string; readonly confidence: number }

/** One recognition at a time on a shared worker; a stuck job is abandoned and the worker restarted. */
export function recognize(image: Uint8Array): Promise<OcrResult> {
  if (pending >= MAX_PENDING) return Promise.reject(new Error("ocr-busy"));
  pending++;
  const run = async (): Promise<OcrResult> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("ocr-timeout")), OCR_TIMEOUT_MS)));
    try {
      const { data } = await Promise.race([getWorker().then((worker) => worker.recognize(Buffer.from(image))), timeout]);
      return { text: data.text, confidence: data.confidence };
    } catch (e) {
      resetWorker();
      throw e;
    } finally { clearTimeout(timer); }
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next.finally(() => { pending--; });
}
