export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_PDF_BYTES = 2 * 1024 * 1024;
// Explicit types, not image/*: phones convert HEIC to JPEG when the picker only lists JPEG and PNG.
export const RECEIPT_ACCEPT = "image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf";

type Candidate = Pick<File, "name" | "type" | "size">;

const isPdf = (f: Candidate) => f.type === "application/pdf" || (f.type === "" && /\.pdf$/i.test(f.name));
const isImage = (f: Candidate) => f.type === "image/jpeg" || f.type === "image/png" || (f.type === "" && /\.(jpe?g|png)$/i.test(f.name));

/** Client-side pre-check that mirrors the server limits. The server still validates the file signature. */
export function validateReceiptFile(f: Candidate, opts: { readonly imageSizeUnchecked?: boolean } = {}): string | null {
  if (/image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) return "HEIC photos aren't supported. Share the photo as a JPG, or take a screenshot.";
  const pdf = isPdf(f);
  if (!pdf && !isImage(f)) return "That file type isn't supported. Choose a JPG, PNG or PDF of a receipt.";
  if (f.size === 0) return "That file is empty. Choose another.";
  if (pdf && f.size > MAX_PDF_BYTES) return "That PDF is over 2 MB. Choose a smaller one.";
  if (!pdf && !opts.imageSizeUnchecked && f.size > MAX_IMAGE_BYTES) return "That image is over 6 MB. Choose a smaller one.";
  return null;
}
