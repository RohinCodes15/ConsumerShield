import { expect, it } from "vitest";
import { parsePurchases } from "./storage";

const claim = { kind: "return", item: null, eligibility: "possible", deadline: "2026-12-20", sources: ["https://example.com/returns"], documents: [], steps: [], draft: "Hello" };
const purchase = (claims?: unknown) => ({
  id: "p1", merchant: "Store", item: "Thing", price: 5, purchasedOn: "2026-12-01", returnDays: 14, warrantyMonths: 0, source: "receipt-scan",
  protection: { returnBy: "2026-12-15", returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...(claims === undefined ? {} : { claims }) },
});

it("round-trips saved claim guidance through storage, without the draft message", () => {
  const withoutDraft = Object.fromEntries(Object.entries(claim).filter(([key]) => key !== "draft"));
  const json = JSON.stringify([purchase([claim])]);
  expect(parsePurchases(json)?.[0].protection?.claims).toEqual([withoutDraft]);
});

it("still loads older saves that have no claims", () => {
  expect(parsePurchases(JSON.stringify([purchase()]))).not.toBeNull();
});

it("rejects tampered claims, including non-HTTPS source links", () => {
  expect(parsePurchases(JSON.stringify([purchase([{ ...claim, sources: ["javascript:alert(1)"] }])]))).toBeNull();
  expect(parsePurchases(JSON.stringify([purchase([{ ...claim, eligibility: "confirmed" }])]))).toBeNull();
});
