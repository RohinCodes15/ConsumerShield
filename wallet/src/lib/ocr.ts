"use client";

// Reads text from a receipt photo inside the browser with Tesseract. The photo never leaves the device.
// The reader's files are served by this site from /ocr (see scripts/copy-ocr.mjs).

import type { Worker } from "tesseract.js";

const TARGET_WIDTH = 1400;

let workerPromise: Promise<Worker> | null = null;
let onProgress: ((p: number) => void) | null = null;

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr",
        gzip: true,
        logger: (m) => {
          if (m.status === "recognizing text") onProgress?.(m.progress);
        },
      });
      // Receipts are one column of lines: reading them as a single block keeps each price on its item's line.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/** Starts loading the reader in the background so the first scan is faster. */
export function warmUpReader() {
  getWorker().catch(() => {});
}

/** Grayscale, resize and stretch contrast: Tesseract reads cleaner from this than from a raw phone photo. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(2.5, TARGET_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas not available");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = img.data;
  let min = 255;
  let max = 0;
  for (let i = 0; i < px.length; i += 4) {
    const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    px[i] = g;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  const range = Math.max(1, max - min);
  for (let i = 0; i < px.length; i += 4) {
    const v = ((px[i] - min) / range) * 255;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export class UnreadableImageError extends Error {}

/** Returns the text on the receipt. `progress` gets 0 to 1 while reading. */
export async function readReceipt(file: Blob, progress?: (p: number) => void): Promise<string> {
  let canvas: HTMLCanvasElement;
  try {
    canvas = await prepare(file);
  } catch {
    throw new UnreadableImageError("This photo couldn't be opened.");
  }
  const worker = await getWorker();
  onProgress = progress ?? null;
  try {
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    onProgress = null;
  }
}
