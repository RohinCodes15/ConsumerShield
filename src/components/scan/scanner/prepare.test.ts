import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_SIDE, fitWithin } from "./prepare";
import { validateReceiptFile } from "./file";

const SERVER_MAX_PIXELS = 12_000_000;

describe("fitWithin", () => {
  it("leaves images at or under the limit alone", () => {
    expect(fitWithin(1170, 2532)).toEqual({ width: 1170, height: 2532, scaled: false });
    expect(fitWithin(MAX_UPLOAD_SIDE, 2000)).toEqual({ width: 3000, height: 2000, scaled: false });
  });
  it("scales a 12 MP phone photo under the server pixel cap, keeping the aspect ratio", () => {
    const landscape = fitWithin(4032, 3024);
    const portrait = fitWithin(3024, 4032);
    expect(landscape).toEqual({ width: 3000, height: 2250, scaled: true });
    expect(portrait).toEqual({ width: 2250, height: 3000, scaled: true });
    expect(landscape.width * landscape.height).toBeLessThan(SERVER_MAX_PIXELS);
  });
  it("keeps every size under the server pixel cap even for square images", () => {
    expect(fitWithin(8000, 8000).width * fitWithin(8000, 8000).height).toBeLessThan(SERVER_MAX_PIXELS);
  });
  it("never produces a zero-sized side", () => {
    expect(fitWithin(100000, 1).height).toBeGreaterThanOrEqual(1);
  });
});

describe("validateReceiptFile before downscaling", () => {
  const big = { name: "IMG.jpg", type: "image/jpeg", size: 7 * 1024 * 1024 };
  it("defers the image size check so large photos can be scaled first", () => {
    expect(validateReceiptFile(big, { imageSizeUnchecked: true })).toBeNull();
    expect(validateReceiptFile(big)).toMatch(/6 MB/);
  });
  it("still checks the type and PDF size when the image size check is deferred", () => {
    expect(validateReceiptFile({ name: "a.txt", type: "text/plain", size: 10 }, { imageSizeUnchecked: true })).toMatch(/isn't supported/);
    expect(validateReceiptFile({ name: "a.pdf", type: "application/pdf", size: 3 * 1024 * 1024 }, { imageSizeUnchecked: true })).toMatch(/2 MB/);
  });
});
