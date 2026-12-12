import { describe, expect, it } from "vitest";
import type { Purchase } from "./purchases";
import { hasDemoRows, savedReceipt } from "./handoff";

const row = (over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "Apple", item: "Case", price: 20, purchasedOn: "2026-12-06", returnDays: 14, warrantyMonths: 0, source: "receipt-scan", ...over,
});

describe("savedReceipt", () => {
  const rows = [row({ id: "a", receiptId: "r1" }), row({ id: "b", receiptId: "r1", item: "Cable" }), row({ id: "c", receiptId: "r2", merchant: "Target" })];

  it("names the store, counts the lines and points at the first one", () => {
    expect(savedReceipt(rows, "r1")).toEqual({ receiptId: "r1", merchant: "Apple", count: 2, firstId: "a" });
  });
  it("is null for an unknown, missing or malformed id, so a hand-edited URL shows nothing", () => {
    expect(savedReceipt(rows, "nope")).toBeNull();
    expect(savedReceipt(rows, null)).toBeNull();
    expect(savedReceipt(rows, "")).toBeNull();
    expect(savedReceipt(rows, "r1&x=<script>")).toBeNull();
  });
});

describe("hasDemoRows", () => {
  it("is true only while a starter row is on the dashboard", () => {
    expect(hasDemoRows([row(), row({ id: "d", source: "demo-seed" })])).toBe(true);
    expect(hasDemoRows([row()])).toBe(false);
    expect(hasDemoRows([])).toBe(false);
  });
});
