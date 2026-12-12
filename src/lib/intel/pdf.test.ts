import { EventEmitter } from "node:events";
import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ instances: [] as { emit: (event: string, value?: unknown) => boolean; terminate: ReturnType<typeof vi.fn> }[], options: [] as { resourceLimits: { maxOldGenerationSizeMb: number }; workerData: { maxChars: number; maxPages: number } }[] }));
vi.mock("node:worker_threads", () => ({ Worker: class extends EventEmitter {
  terminate = vi.fn(async () => 0);
  constructor(_source: string, options: (typeof mocks.options)[number]) { super(); mocks.instances.push(this); mocks.options.push(options); }
} }));
import { pdfText, PDF_TIMEOUT_MS, MAX_PDF_TEXT_CHARS } from "./pdf";
afterEach(() => { vi.useRealTimers(); mocks.instances.length = 0; mocks.options.length = 0; });
it("admits one PDF, caps heap/pages/text, terminates on timeout and then recovers", async () => {
  vi.useFakeTimers();
  const signal = new AbortController().signal;
  const pending = pdfText(new Uint8Array([1]), signal);
  const rejected = expect(pending).rejects.toThrow("PDF deadline exceeded");
  await expect(pdfText(new Uint8Array([1]), signal)).rejects.toThrow("ocr-busy");
  expect(mocks.options[0]).toMatchObject({ resourceLimits: { maxOldGenerationSizeMb: 96 }, workerData: { maxPages: 5, maxChars: MAX_PDF_TEXT_CHARS } });
  await vi.advanceTimersByTimeAsync(PDF_TIMEOUT_MS + 1); await rejected;
  expect(mocks.instances[0].terminate).toHaveBeenCalledOnce();
  const next = pdfText(new Uint8Array([1]), signal);
  mocks.instances[1].emit("message", { text: "valid receipt" });
  await expect(next).resolves.toBe("valid receipt");
});
it("terminates on caller cancellation, worker crash and excessive text", async () => {
  const controller = new AbortController();
  const cancelled = pdfText(new Uint8Array([1]), controller.signal);
  const rejection = expect(cancelled).rejects.toThrow("cancelled");
  controller.abort(new Error("cancelled")); await rejection;
  expect(mocks.instances[0].terminate).toHaveBeenCalledOnce();
  const crashed = pdfText(new Uint8Array([1]), new AbortController().signal);
  const crash = expect(crashed).rejects.toThrow("pdf-worker-exit");
  mocks.instances[1].emit("exit", 1); await crash;
  const huge = pdfText(new Uint8Array([1]), new AbortController().signal);
  const size = expect(huge).rejects.toThrow("invalid-pdf");
  mocks.instances[2].emit("message", { text: "x".repeat(MAX_PDF_TEXT_CHARS + 1) }); await size;
});

it("releases the PDF slot even if worker shutdown rejects", async () => {
  const signal = new AbortController().signal;
  const pending = pdfText(new Uint8Array([1]), signal);
  mocks.instances[0].terminate.mockRejectedValueOnce(new Error("shutdown failed"));
  mocks.instances[0].emit("message", { text: "first" });
  await expect(pending).rejects.toThrow("shutdown failed");
  const retry = pdfText(new Uint8Array([1]), signal);
  mocks.instances[1].emit("message", { text: "second" });
  await expect(retry).resolves.toBe("second");
});
