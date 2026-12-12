import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ recognize: vi.fn(), preprocess: vi.fn() }));
vi.mock("./ocr", () => ({ recognize: mocks.recognize }));
vi.mock("./preprocess", () => ({ PREPROCESS_PASSES: ["enhanced", "contrast"], prepareImage: async (bytes: Uint8Array) => bytes, preprocess: mocks.preprocess }));
import { extractReceipt } from "./extract";
import { EXTRACTION_TIMEOUT_MS } from "./deadline";
const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,0,0,0,0,0,0,0,100,0,0,0,100]);
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks(); });
it("caps the entire extraction, including a stalled recognition or queue wait", async () => {
  vi.useFakeTimers();
  mocks.recognize.mockImplementation(() => new Promise(() => {}));
  const pending = extractReceipt(png, { today: "2026-12-11" });
  await vi.advanceTimersByTimeAsync(EXTRACTION_TIMEOUT_MS + 1);
  expect(await pending).toMatchObject({ ok: false, code: "timeout" });
  expect((mocks.recognize.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
});
it("uses the same deadline for preprocessing and starts no later pass", async () => {
  vi.useFakeTimers();
  mocks.recognize.mockResolvedValue({ text: "Store\nSome illegible text", confidence: 10 });
  mocks.preprocess.mockImplementation(() => new Promise(() => {}));
  const pending = extractReceipt(png, { today: "2026-12-11" });
  await vi.advanceTimersByTimeAsync(EXTRACTION_TIMEOUT_MS + 1);
  expect(await pending).toMatchObject({ ok: false, code: "timeout" });
  expect(mocks.recognize).toHaveBeenCalledTimes(1);
  expect((mocks.preprocess.mock.calls[0][2] as AbortSignal).aborted).toBe(true);
});
it("rejects excess whole extractions and releases admission after cancellation", async () => {
  mocks.recognize.mockImplementation(() => new Promise(() => {}));
  const controller = new AbortController();
  const jobs = [extractReceipt(png, { today: "2026-12-11", signal: controller.signal }), extractReceipt(png, { today: "2026-12-11", signal: controller.signal })];
  expect(await extractReceipt(png, { today: "2026-12-11" })).toMatchObject({ ok: false, code: "rate-limited" });
  controller.abort(new DOMException("Cancelled", "TimeoutError"));
  await Promise.all(jobs);
  expect(await extractReceipt(png, { today: "2026-12-11", signal: controller.signal })).toMatchObject({ ok: false, code: "timeout" });
});
