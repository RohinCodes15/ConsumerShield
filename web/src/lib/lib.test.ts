import { describe, expect, it } from "vitest";
import { deriveAlerts, matchRecall } from "./alerts";
import { draftClaim } from "./claim";
import { addDays, addMonths, daysBetween } from "./dates";
import { demoPurchases, type Purchase } from "./purchases";
import { parseStored } from "./store";

const TODAY = "2026-12-11";

const purchase = (over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", item: "Test Lamp", merchant: "Shop", price: 20, purchasedOn: TODAY,
  returnDays: 30, warrantyMonths: 12, source: "demo", ...over,
});

describe("dates", () => {
  it("adds days across a month end", () => expect(addDays("2026-01-30", 3)).toBe("2026-02-02"));
  it("clamps months to the last day", () => expect(addMonths("2026-01-31", 1)).toBe("2026-02-28"));
  it("counts days, negative for the past", () => {
    expect(daysBetween(TODAY, "2026-12-20")).toBe(9);
    expect(daysBetween(TODAY, "2026-12-01")).toBe(-10);
  });
});

describe("alerts", () => {
  it("flags a return window closing within a week as urgent", () => {
    const [a] = deriveAlerts([purchase({ purchasedOn: addDays(TODAY, -25) })], TODAY);
    expect(a).toMatchObject({ kind: "return", severity: "urgent", title: "Return window closes in 5 days" });
  });

  it("ignores windows that are far away or already closed", () => {
    expect(deriveAlerts([purchase()], TODAY)).toEqual([]);
    expect(deriveAlerts([purchase({ purchasedOn: addDays(TODAY, -40) })], TODAY)).toEqual([]);
  });

  it("flags a warranty ending within 30 days", () => {
    const [a] = deriveAlerts([purchase({ returnDays: 0, purchasedOn: addDays(addMonths(TODAY, -12), 20) })], TODAY);
    expect(a).toMatchObject({ kind: "warranty", severity: "soon" });
  });

  it("matches demo recalls by name and adds price drops", () => {
    expect(matchRecall("Warmly Space Heater")).toBeDefined();
    expect(matchRecall("Kettle")).toBeUndefined();
    const kinds = deriveAlerts([purchase({ item: "Big Space Heater", priceDrop: 10 })], TODAY).map((a) => a.kind);
    expect(kinds).toEqual(["recall", "refund"]);
  });

  it("puts the most urgent alert first in the demo data", () => {
    const alerts = deriveAlerts(demoPurchases(TODAY), TODAY);
    expect(alerts.length).toBeGreaterThan(3);
    expect(alerts[0]).toMatchObject({ purchaseId: "demo-heater", severity: "urgent" });
  });
});

describe("claim", () => {
  it("drafts a plain message with the purchase details", () => {
    const d = draftClaim(purchase(), "return");
    expect(d.body).toContain("return the Test Lamp");
    expect(d.body).toContain("$20.00");
    expect(d.body).toContain("Please let me know the next steps");
    expect(d.bring.length).toBeGreaterThan(0);
  });
});

describe("storage", () => {
  it("falls back to demo data when empty or corrupt", () => {
    expect(parseStored(null, TODAY)).toHaveLength(6);
    expect(parseStored("{not json", TODAY)).toHaveLength(6);
    expect(parseStored('[{"id":1}]', TODAY)).toHaveLength(6);
  });
  it("keeps valid saved data, including an empty list", () => {
    expect(parseStored(JSON.stringify([purchase()]), TODAY)).toHaveLength(1);
    expect(parseStored("[]", TODAY)).toEqual([]);
  });
});
