import sharp from "sharp";
import { abortable } from "./deadline";
import { MAX_IMAGE_PIXELS } from "./upload";

/** Passes tried in order until one reads cleanly. "enhanced" fixes size and contrast; "contrast" adds local equalisation for faded or uneven photos. */
export const PREPROCESS_PASSES = ["enhanced", "contrast"] as const;
export type PreprocessPass = (typeof PREPROCESS_PASSES)[number];

sharp.concurrency(1);
sharp.cache({ memory: 16, files: 0, items: 16 });

const MIN_WIDTH = 1600;
const MAX_WIDTH = 2400;

/** Honour EXIF rotation, flatten transparency, grey, stretch contrast, and scale to a width Tesseract reads well. */
export async function preprocess(bytes: Uint8Array, pass: PreprocessPass, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted();
  const input = Buffer.from(bytes);
  const { width = MIN_WIDTH } = await sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  signal?.throwIfAborted();
  const target = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
  let image = sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS })
    .rotate()
    .flatten({ background: "#ffffff" })
    .grayscale()
    .resize({ width: target, height: 4000, fit: "inside", kernel: "lanczos3" })
    .normalize();
  image = pass === "contrast" ? image.clahe({ width: 48, height: 48, maxSlope: 3 }).sharpen({ sigma: 1.5 }) : image.sharpen({ sigma: 1 });
  const abort = () => image.destroy(signal?.reason instanceof Error ? signal.reason : new Error("cancelled"));
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const work = image.png().toBuffer();
    return new Uint8Array(await (signal ? abortable(work, signal) : work));
  } finally { signal?.removeEventListener("abort", abort); }
}

/** Keep original pixels for normal receipts; bound the raster handed to Tesseract for large phone photos. */
export async function prepareImage(bytes: Uint8Array, signal: AbortSignal): Promise<Uint8Array> {
  signal.throwIfAborted();
  const input = sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS });
  const { width = 0, height = 0 } = await abortable(input.metadata(), signal);
  if (width <= MAX_WIDTH && height <= 4000) return bytes;
  const image = input.rotate().resize({ width: MAX_WIDTH, height: 4000, fit: "inside", withoutEnlargement: true }).png();
  const abort = () => image.destroy(signal.reason instanceof Error ? signal.reason : new Error("cancelled"));
  signal.addEventListener("abort", abort, { once: true });
  try { return new Uint8Array(await abortable(image.toBuffer(), signal)); }
  finally { signal.removeEventListener("abort", abort); }
}
