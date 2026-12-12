import { afterEach, expect, it, vi } from "vitest";
import { extractFile } from "./client";

const file = () => new File([new Uint8Array([137, 80, 78, 71])], "costco.png", { type: "image/png" });
const stub = (impl: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(impl));
afterEach(() => vi.unstubAllGlobals());

// Regression: an empty HTTP 500 (stale build, crashed route) used to read as "We could not reach the server".
it("reports an empty 500 as a server problem with its status, not a connection failure", async () => {
  stub(async () => new Response(null, { status: 500 }));
  const res = await extractFile(file());
  expect(res.ok).toBe(false);
  if (!res.ok) { expect(res.message).toContain("HTTP 500"); expect(res.message).not.toMatch(/could not reach/i); }
});

it("reports an HTML error page as an unexpected reply with its status", async () => {
  stub(async () => new Response("<html>Bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } }));
  const res = await extractFile(file());
  if (res.ok) throw new Error("expected failure");
  expect(res.message).toContain("HTTP 502");
});

it("reports JSON that lacks the envelope as unexpected, even on 200", async () => {
  stub(async () => Response.json({ hello: "world" }));
  const res = await extractFile(file());
  if (res.ok) throw new Error("expected failure");
  expect(res.message).toContain("HTTP 200");
});

it("keeps the connection message for requests that never got a response", async () => {
  stub(async () => { throw new TypeError("Failed to fetch"); });
  const res = await extractFile(file());
  if (res.ok) throw new Error("expected failure");
  expect(res.message).toMatch(/could not reach the server/i);
});

it("passes server error envelopes through untouched", async () => {
  stub(async () => Response.json({ ok: false, code: "too-large", message: "The image is too large to process. Resize it and try again." }, { status: 413 }));
  expect(await extractFile(file())).toEqual({ ok: false, code: "too-large", message: "The image is too large to process. Resize it and try again." });
});

it("does not report a cancelled upload as a connection failure", async () => {
  const controller = new AbortController();
  stub(async () => { controller.abort(); throw new DOMException("Aborted", "AbortError"); });
  const res = await extractFile(file(), controller.signal);
  if (res.ok) throw new Error("expected failure");
  expect(res.message).not.toMatch(/could not reach/i);
});

it("sends the file as multipart and forwards the abort signal", async () => {
  const fetchMock = vi.fn(async () => Response.json({ ok: true, data: { draft: {} } }));
  vi.stubGlobal("fetch", fetchMock);
  const controller = new AbortController();
  await extractFile(file(), controller.signal);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("/api/extract");
  expect(init.body).toBeInstanceOf(FormData);
  expect(init.signal).toBe(controller.signal);
});
