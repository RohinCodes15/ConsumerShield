import sharp from "sharp";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const ocr = vi.hoisted(() => ({ recognize: vi.fn() }));
vi.mock("./ocr", () => ocr);

import { extractReceipt } from "./extract";
import { repairItemName } from "./normalize";
import { prepareImage, preprocess } from "./preprocess";

const GOOD = "TARGET\n11/14/2026\nKTL 1.7L SS 34.99\nUSB-C CBL 6FT 12.49\nSUBTOTAL 47.48\nTAX 7% 3.32\nTOTAL 50.80";
const NOISY = "TARGET\nKTL 1.7L 5S 34.9\nUSB-C CBL 12.49\nTOTAL 5O.8";
let png: Uint8Array;

beforeAll(async () => {
  png = new Uint8Array(await sharp({ create: { width: 400, height: 600, channels: 3, background: "#ffffff" } }).png().toBuffer());
});
beforeEach(() => ocr.recognize.mockReset());

it("reads once when the first pass raises no errors or warnings", async () => {
  ocr.recognize.mockResolvedValue({ text: GOOD, confidence: 92 });
  const res = await extractReceipt(png, { today: "2026-12-11" });
  expect(res.ok).toBe(true);
  expect(ocr.recognize).toHaveBeenCalledTimes(1);
});

it("retries on preprocessed images when the first read is poor and keeps the better draft", async () => {
  ocr.recognize.mockResolvedValueOnce({ text: NOISY, confidence: 55 }).mockResolvedValue({ text: GOOD, confidence: 90 });
  const res = await extractReceipt(png, { today: "2026-12-11" });
  expect(res.ok && res.data.draft.totalCents).toBe(5080);
  expect(ocr.recognize.mock.calls.length).toBeGreaterThan(1);
  const retried = ocr.recognize.mock.calls[1][0] as Uint8Array;
  expect((await sharp(retried).metadata()).width).toBe(1600);
});

it("keeps the first draft when preprocessed passes read worse", async () => {
  ocr.recognize.mockResolvedValueOnce({ text: GOOD.replace("TOTAL 50.80", "TOTAL 99.99"), confidence: 80 }).mockResolvedValue({ text: NOISY, confidence: 40 });
  const res = await extractReceipt(png, { today: "2026-12-11" });
  expect(res.ok && res.data.draft.merchant?.toUpperCase()).toBe("TARGET");
  expect(res.ok && res.data.draft.items.length).toBe(2);
});

it("fails cleanly when no pass finds text", async () => {
  ocr.recognize.mockResolvedValue({ text: "  ", confidence: 0 });
  expect(await extractReceipt(png, { today: "2026-12-11" })).toMatchObject({ ok: false, code: "extraction-failed" });
});

it("preprocess returns a PNG scaled to a readable width", async () => {
  for (const pass of ["enhanced", "contrast"] as const) {
    const meta = await sharp(await preprocess(png, pass)).metadata();
    expect(meta).toMatchObject({ format: "png", width: 1600 });
  }
});

it("repairs OCR slips only when exactly one known word results", () => {
  expect(repairItemName("WATER BIL 320Z SS")).toBe("WATER BTL 32OZ SS");
  expect(repairItemName("SPK BT PRIBL SONY")).toBe("SPK BT PRTBL SONY");
  expect(repairItemName("TENT 4P TRAIL")).toBe("TENT 4P TRAIL");
  expect(repairItemName("ZXQ WIDGET")).toBe("ZXQ WIDGET");
  expect(repairItemName("DR-HSH015")).toBe("DR-HSH015");
});

it("bounds the initial OCR raster while preserving normal receipt pixels", async () => {
  const signal = new AbortController().signal;
  expect(await prepareImage(png, signal)).toBe(png);
  const large = new Uint8Array(await sharp({ create: { width: 3000, height: 4000, channels: 3, background: "white" } }).png().toBuffer());
  expect(await sharp(await prepareImage(large, signal)).metadata()).toMatchObject({ width: 2400, height: 3200 });
  const tall = new Uint8Array(await sharp({ create: { width: 50, height: 6000, channels: 3, background: "white" } }).png().toBuffer());
  expect((await sharp(await preprocess(tall, "enhanced")).metadata()).height).toBe(4000);
  const controller = new AbortController(); controller.abort(new Error("cancelled"));
  await expect(prepareImage(png, controller.signal)).rejects.toThrow("cancelled");
});
