import type { ApiError } from "./schema";

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 6000;
export const MAX_IMAGE_PIXELS = 12_000_000;
export const MAX_PDF_PAGES = 5;
export const MAX_PDF_BYTES = 2 * 1024 * 1024;

export type UploadKind = "jpeg" | "png" | "pdf";

const startsWith = (b: Uint8Array, sig: readonly number[]) => sig.every((v, i) => b[i] === v);

/** The file's real type from its first bytes. The browser-declared type and extension are never trusted. */
export function sniffKind(b: Uint8Array): UploadKind | null {
  if (b.length < 12) return null;
  if (startsWith(b, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  return null;
}

/** Width and height from the header without decoding pixels; used to refuse decompression bombs. */
export function imageSize(b: Uint8Array, kind: "jpeg" | "png"): { width: number; height: number } | null {
  if (kind === "png") {
    if (b.length < 24) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  let i = 2;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const len = dv.getUint16(i + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
    i += 2 + len;
  }
  return null;
}

const fail = (code: ApiError["code"], message: string): ApiError => ({ ok: false, code, message });

export function validateUpload(bytes: Uint8Array): { ok: true; kind: UploadKind } | ApiError {
  if (bytes.length === 0) return fail("invalid-upload", "The file is empty. Choose a photo or PDF of a receipt.");
  if (bytes.length > MAX_UPLOAD_BYTES) return fail("too-large", `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB. Use a smaller photo or a PDF.`);
  const kind = sniffKind(bytes);
  if (!kind) return fail("unsupported-type", "That file is not a JPG, PNG or PDF. Choose a photo or PDF of a receipt.");
  if (kind === "pdf" && bytes.length > MAX_PDF_BYTES) return fail("too-large", "The PDF is larger than 2 MB. Upload only the receipt page.");
  if (kind !== "pdf") {
    const size = imageSize(bytes, kind);
    if (!size || size.width < 1 || size.height < 1) return fail("invalid-upload", "The image could not be read. Try another photo.");
    if (size.width > MAX_IMAGE_SIDE || size.height > MAX_IMAGE_SIDE || size.width * size.height > MAX_IMAGE_PIXELS) {
      return fail("too-large", "The image is too large to process. Resize it and try again.");
    }
  }
  return { ok: true, kind };
}
