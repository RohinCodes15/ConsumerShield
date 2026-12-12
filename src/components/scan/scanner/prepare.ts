/** Longest side sent to the server. 3000 px keeps receipt text legible and any aspect ratio under the 12 MP server cap. */
export const MAX_UPLOAD_SIDE = 3000;
const RECOMPRESS_ABOVE_BYTES = 4 * 1024 * 1024;
const JPEG_QUALITY = 0.92;

export function fitWithin(width: number, height: number, maxSide: number = MAX_UPLOAD_SIDE): { readonly width: number; readonly height: number; readonly scaled: boolean } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  if (scale === 1) return { width, height, scaled: false };
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), scaled: true };
}

const toJpeg = (canvas: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));

/**
 * Phone photos are routinely 12 MP and 4 to 8 MB. Scale them down in the browser so the real pixels still reach the
 * server's OCR, instead of being refused. Anything that is not a large JPEG or PNG is returned untouched, and any
 * decoding problem returns the original so the server can give its own answer.
 */
export async function prepareReceiptFile(file: File): Promise<File> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") return file;
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { return file; }
  try {
    const target = fitWithin(bitmap.width, bitmap.height);
    if (!target.scaled && file.size <= RECOMPRESS_ABOVE_BYTES) return file;
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, target.width, target.height);
    context.drawImage(bitmap, 0, 0, target.width, target.height);
    const blob = await toJpeg(canvas);
    if (!blob || (!target.scaled && blob.size >= file.size)) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "receipt"}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
