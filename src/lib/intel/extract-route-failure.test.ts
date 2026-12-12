import { beforeEach, expect, it, vi } from "vitest";
import { resetRateLimits } from "./ratelimit";

vi.mock("./extract", () => ({ extractReceipt: vi.fn(async () => { throw new Error("native OCR crash: COSTCO WHOLESALE 308.16"); }) }));
const { POST } = await import("../../app/api/extract/route");

const upload = () => {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" }), "receipt.png");
  return new Request("http://localhost/api/extract", { method: "POST", body: form });
};
beforeEach(() => { resetRateLimits(); vi.spyOn(console, "error").mockImplementation(() => undefined); });

// Regression: an exception inside extraction escaped as an empty Next 500, which the client showed as "could not reach the server".
it("answers an unexpected extraction crash with the JSON error envelope", async () => {
  const response = await POST(upload());
  expect(response.status).toBe(500);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(await response.json()).toMatchObject({ ok: false, code: "internal" });
});

it("never echoes or logs receipt text from the underlying error", async () => {
  const response = await POST(upload());
  expect(JSON.stringify(await response.json())).not.toContain("COSTCO");
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("COSTCO");
});
