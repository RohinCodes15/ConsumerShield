import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { filterPurchases, summaryCounts } from "./dashboard-view";
import type { Purchase, SavedProtection } from "./purchases";

const TODAY = "2026-12-11";
const prot = (over: Partial<SavedProtection> = {}): SavedProtection => ({ returnBy: addDays(TODAY, 30), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...over });
const row = (id: string, merchant: string, item: string, p: Partial<SavedProtection> | null, over: Partial<Purchase> = {}): Purchase => ({
  id, merchant, item, price: 10, purchasedOn: addDays(TODAY, -5), returnDays: 30, warrantyMonths: 0, source: "receipt-scan", ...(p ? { protection: prot(p) } : {}), ...over,
});
const notice = { title: "Lamp recalled", url: "https://www.cpsc.gov/Recalls/2026/x", publishedOn: "2026-12-01", level: "possible" as const, source: "cpsc" as const, noticeId: "26-1" };

const all: Purchase[] = [
  row("soon", "Apple", "USB-C case", { returnBy: addDays(TODAY, 3) }, { receiptId: "r1" }),
  row("later", "Apple", "Cable", { returnBy: addDays(TODAY, 30) }, { receiptId: "r1" }),
  row("gone", "Target", "Desk lamp", { returnBy: addDays(TODAY, -2), returnStatus: "expired" }, { receiptId: "r2" }),
  row("recall", "Lowe's", "Clip-on lamp", { recalls: [notice] }, { receiptId: "r3" }),
  row("demo", "Demo Store", "Demo item", null, { source: "demo-seed", returnDays: 0 }),
];

describe("summaryCounts", () => {
  it("counts only what is on the dashboard, by the same rules the timeline uses", () => {
    expect(summaryCounts(all, TODAY)).toEqual({ purchases: 5, receipts: 4, openDeadlines: 3, closingSoon: 1, recallToRead: 1 });
  });
  it("is all zeros for an empty dashboard", () => {
    expect(summaryCounts([], TODAY)).toEqual({ purchases: 0, receipts: 0, openDeadlines: 0, closingSoon: 0, recallToRead: 0 });
  });
});

describe("filterPurchases", () => {
  const ids = (xs: readonly Purchase[]) => xs.map((p) => p.id).sort();
  it("returns everything for the all filter and an empty search", () => {
    expect(ids(filterPurchases(all, TODAY, { filter: "all", query: "" }))).toEqual(ids(all));
  });
  it("narrows by deadline state", () => {
    expect(ids(filterPurchases(all, TODAY, { filter: "soon", query: "" }))).toEqual(["soon"]);
    expect(ids(filterPurchases(all, TODAY, { filter: "expired", query: "" }))).toEqual(["gone"]);
    expect(ids(filterPurchases(all, TODAY, { filter: "recall", query: "" }))).toEqual(["recall"]);
    expect(ids(filterPurchases(all, TODAY, { filter: "open", query: "" }))).toEqual(["later", "recall", "soon"]);
  });
  it("searches store and item names, ignoring case and extra spaces", () => {
    expect(ids(filterPurchases(all, TODAY, { filter: "all", query: "  APPLE " }))).toEqual(["later", "soon"]);
    expect(ids(filterPurchases(all, TODAY, { filter: "all", query: "lamp" }))).toEqual(["gone", "recall"]);
  });
  it("combines search and filter", () => {
    expect(ids(filterPurchases(all, TODAY, { filter: "open", query: "lamp" }))).toEqual(["recall"]);
  });
  it("treats search text as plain text, never as a pattern", () => {
    expect(filterPurchases(all, TODAY, { filter: "all", query: ".*" })).toEqual([]);
    expect(filterPurchases(all, TODAY, { filter: "all", query: "(" })).toEqual([]);
  });
});
