import { describe, expect, it } from "vitest";
import { deriveAlerts, matchRecall } from "./alerts";
import { draftClaim } from "./claim";
import { addDays, addMonths, daysBetween } from "./dates";
import { SAMPLE_RECEIPTS, createSeedPurchases, purchaseFromSample, type Purchase } from "./purchases";
import { parsePurchases, withClaim, withPurchase, withoutPurchase } from "./storage";

const TODAY = "2026-12-10";
const buy = (over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "DemoMart", item: "Desk Lamp", price: 40, purchasedOn: TODAY,
  returnDays: 30, warrantyMonths: 12, source: "demo-seed", ...over,
});

describe("dates", () => {
  it("counts whole days across a month boundary", () => {
    expect(daysBetween("2026-11-28", "2026-12-03")).toBe(5);
  });
  it("clamps month addition to the last day of a shorter month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("adds days without timezone drift", () => {
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
  });
});

describe("deriveAlerts", () => {
  it("flags a return window closing within a week as urgent", () => {
    const [alert] = deriveAlerts([buy({ purchasedOn: addDays(TODAY, -27) })], TODAY);
    expect(alert).toMatchObject({ kind: "return", severity: "urgent", daysLeft: 3 });
  });
  it("marks a window closing in two weeks as soon, and ignores one further out", () => {
    expect(deriveAlerts([buy({ purchasedOn: addDays(TODAY, -20) })], TODAY)[0]).toMatchObject({ kind: "return", severity: "soon" });
    expect(deriveAlerts([buy({ purchasedOn: addDays(TODAY, -5), warrantyMonths: 0 })], TODAY)).toEqual([]);
  });
  it("does not alert once the return window has closed", () => {
    expect(deriveAlerts([buy({ purchasedOn: addDays(TODAY, -60), warrantyMonths: 0 })], TODAY)).toEqual([]);
  });
  it("alerts when a warranty ends within 30 days", () => {
    const alerts = deriveAlerts([buy({ purchasedOn: addDays(addMonths(TODAY, -12), 20), returnDays: 0 })], TODAY);
    expect(alerts[0]).toMatchObject({ kind: "warranty", daysLeft: 20 });
  });
  it("matches a demo recall by item name and says it is demo data", () => {
    const [alert] = deriveAlerts([buy({ item: "Brightside Air Fryer 5L", returnDays: 0, warrantyMonths: 0 })], TODAY);
    expect(alert.kind).toBe("recall");
    expect(alert.title).toContain("demo");
    expect(matchRecall("Desk Lamp")).toBeUndefined();
  });
  it("offers a price adjustment only while the return window is open and never promises one", () => {
    const open = deriveAlerts([buy({ priceDrop: 15, purchasedOn: addDays(TODAY, -2), warrantyMonths: 0 })], TODAY).find((a) => a.kind === "refund");
    expect(open?.detail).toMatch(/many don't/i);
    expect(deriveAlerts([buy({ priceDrop: 15, purchasedOn: addDays(TODAY, -90), warrantyMonths: 0 })], TODAY)).toEqual([]);
  });
  it("sorts urgent before soon before info", () => {
    const alerts = deriveAlerts(createSeedPurchases(TODAY), TODAY);
    const ranks = alerts.map((a) => ({ urgent: 0, soon: 1, info: 2 })[a.severity]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(alerts.length).toBeGreaterThanOrEqual(4);
  });
});

describe("draftClaim", () => {
  it("includes purchase facts and never guarantees an outcome", () => {
    const d = draftClaim(buy({ item: "Desk Lamp", price: 40 }), "return");
    expect(d.body).toContain("Desk Lamp");
    expect(d.body).toContain("$40.00");
    expect(d.body.toLowerCase()).not.toContain("guarantee");
    expect(d.bring.length).toBeGreaterThan(0);
  });
  it("references the demo notice id for a recall question", () => {
    expect(draftClaim(buy({ item: "Brightside Air Fryer 5L" }), "recall").body).toContain("DEMO-R-001");
  });
});

describe("storage", () => {
  it("round-trips valid purchases and rejects tampered or malformed data", () => {
    const list = createSeedPurchases(TODAY);
    expect(parsePurchases(JSON.stringify(list))).toEqual(list);
    expect(parsePurchases("not json")).toBeNull();
    expect(parsePurchases(JSON.stringify([{ ...list[0], price: "free" }]))).toBeNull();
    expect(parsePurchases(JSON.stringify([{ ...list[0], source: "other" }]))).toBeNull();
    expect(parsePurchases(null)).toBeNull();
  });
  it("updates immutably", () => {
    const list = [buy()];
    const claim = { reason: "return" as const, startedOn: TODAY, sent: false };
    expect(withClaim(list, "p1", claim)[0].claim).toEqual(claim);
    expect(list[0].claim).toBeUndefined();
    expect(withPurchase(list, buy({ id: "p2" }))).toHaveLength(2);
    expect(withoutPurchase(list, "p1")).toEqual([]);
  });
  it("builds a purchase from a sample receipt dated in the past", () => {
    const p = purchaseFromSample(SAMPLE_RECEIPTS[0], TODAY, "x", "sample-scan");
    expect(daysBetween(p.purchasedOn, TODAY)).toBe(SAMPLE_RECEIPTS[0].daysAgo);
  });
});
