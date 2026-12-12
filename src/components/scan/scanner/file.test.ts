import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, validateReceiptFile } from "./file";

const f = (name: string, type: string, size = 1000) => ({ name, type, size });

describe("validateReceiptFile", () => {
  it("accepts JPG, PNG and PDF within limits", () => {
    expect(validateReceiptFile(f("a.jpg", "image/jpeg"))).toBeNull();
    expect(validateReceiptFile(f("image.png", "image/png"))).toBeNull();
    expect(validateReceiptFile(f("r.pdf", "application/pdf"))).toBeNull();
  });
  it("accepts an untyped file with a receipt extension", () => {
    expect(validateReceiptFile(f("receipt.PNG", ""))).toBeNull();
  });
  it("rejects HEIC with a specific message", () => {
    expect(validateReceiptFile(f("IMG.heic", "image/heic"))).toMatch(/HEIC/);
  });
  it("rejects other types as unsupported", () => {
    expect(validateReceiptFile(f("notes.txt", "text/plain"))).toMatch(/isn't supported/);
    expect(validateReceiptFile(f("pic.gif", "image/gif"))).toMatch(/isn't supported/);
  });
  it("rejects empty and oversized files at the server limits", () => {
    expect(validateReceiptFile(f("a.png", "image/png", 0))).toMatch(/empty/);
    expect(validateReceiptFile(f("a.png", "image/png", MAX_IMAGE_BYTES + 1))).toMatch(/6 MB/);
    expect(validateReceiptFile(f("a.pdf", "application/pdf", MAX_PDF_BYTES + 1))).toMatch(/2 MB/);
    expect(validateReceiptFile(f("a.png", "image/png", MAX_IMAGE_BYTES))).toBeNull();
  });
});
