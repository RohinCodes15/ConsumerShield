import path from "node:path";
import os from "node:os";
import { abortable } from "./deadline";
import type { Worker } from "tesseract.js";

const OCR_TIMEOUT_MS = 30_000;

let workerPromise: Promise<Worker> | null = null;
let pending = 0;
const MAX_PENDING = 4;
let queue: Promise<unknown> = Promise.resolve();

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    const initializing = (async () => {
      const { createWorker } = await import("tesseract.js");
      return createWorker("eng", 1, {
        // Language data ships in node_modules, so no download happens at request time.
        langPath: path.join(process.cwd(), "node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
        cachePath: path.join(os.tmpdir(), "consumershield-tess"),
      });
    })();
    workerPromise = initializing;
    void initializing.catch(() => { if (workerPromise === initializing) workerPromise = null; });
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
export function recognize(image: Uint8Array, signal?: AbortSignal): Promise<OcrResult> {
  signal?.throwIfAborted();
  if (pending >= MAX_PENDING) return Promise.reject(new Error("ocr-busy"));
  pending++;
  const run = async (): Promise<OcrResult> => {
    signal?.throwIfAborted();
    let expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("ocr-timeout")), OCR_TIMEOUT_MS)));
    try {
      const work = getWorker().then((worker) => { if (expired) throw new Error("ocr-timeout"); signal?.throwIfAborted(); return worker.recognize(Buffer.from(image)); });
      const { data } = await (signal ? abortable(Promise.race([work, timeout]), signal) : Promise.race([work, timeout]));
      return { text: data.text, confidence: data.confidence };
    } catch (e) {
      expired = true;
      resetWorker();
      throw e;
    } finally { clearTimeout(timer); }
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  const result = next.finally(() => { pending--; });
  // A waiting caller can expire without terminating another caller's active worker.
  return signal ? abortable(result, signal) : result;
}
