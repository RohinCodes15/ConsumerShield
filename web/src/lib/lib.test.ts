import { describe, expect, it } from "vitest";
import { deriveAlerts } from "./alerts";
import { draftClaim } from "./claim";
import { addDays, addMonths, daysBetween } from "./dates";
import type { Purchase } from "./purchases";
import { findDate, isPaymentLine, parseReceipt, scrubCardNumbers } from "./receipt";
import { keywords, mentionsAll, productName, type RecallMatch } from "./recalls";
import { parseStored } from "./store";

const TODAY = "2026-12-11";

// Text as the reader returns it from the bundled sample receipt.
const SAMPLE = `NORTHGATE MARKET
1450 Elm Street, Springfield
(555) 014-2290
12/04/2026 6:42 PM Store 0118
DREO SPACE HEATER                59.99
ORGANIC BLUEBERRIES                4.98
WHOLE MILK 1 GAL                 3.79
BANANAS                          1.42
PAPER TOWELS 6PK                 9.49
SUBTOTAL                                                79.67
TAX                             5.58
TOTAL                           85.25
VISA CREDIT                       85.25
CARD # 4539 1488 0343 6467
AUTH CODE 088127
RETURNS ACCEPTED WITHIN 30 DAYS
THANK YOU FOR SHOPPING`;

// A pharmacy-style receipt with item codes, a masked card and chip data.
const PHARMACY = `CORNER DRUG CO
Store #0412  Tel 555-201-3344
Nov 28, 2026  14:02
034000123456 CHILDRENS IBUPROFEN 4OZ   7.49 T
071249001122 BABY WIPES 72CT           3.29
2 @ 1.25 GUM                          2.50
SUBTOTAL                              13.28
SALES TAX                              0.62
TOTAL                                 13.90
MASTERCARD ************5521           13.90
CHIP READ  AID A0000000041010
APPROVED  APPR# 51A9C2
CHANGE DUE                             0.00`;

const purchase = (over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "Shop", purchasedOn: TODAY, total: 20,
  items: [{ id: "i1", name: "Test Lamp", price: 20 }],
  returnDays: 30, recalls: {}, checkedOn: TODAY, ...over,
});

const recall: RecallMatch = {
  id: "cpsc-1", source: "CPSC", title: "Lamps recalled", hazard: "Fire hazard.", remedy: "Refund",
  date: "2026-10-01", url: "https://cpsc.gov", reference: "CPSC recall 27-001",
};

describe("receipt parsing", () => {
  it("reads store, date, items and total from the sample", () => {
    const r = parseReceipt(SAMPLE);
    expect(r.merchant).toBe("Northgate Market");
    expect(r.date).toBe("2026-12-04");
    expect(r.items.map((i) => i.name)).toEqual(["Dreo Space Heater", "Organic Blueberries", "Whole Milk 1 Gal", "Bananas", "Paper Towels 6pk"]);
    expect(r.items[0].price).toBe(59.99);
    expect(r.total).toBe(85.25);
    expect(r.returnDays).toBe(30);
  });

  it("removes every card and payment line", () => {
    const r = parseReceipt(SAMPLE);
    expect(r.removedLines).toBe(3);
    expect(JSON.stringify(r)).not.toMatch(/4539|6467|088127|visa/i);
  });

  it("handles item codes, quantities, masked cards and month names", () => {
    const r = parseReceipt(PHARMACY);
    expect(r.merchant).toBe("Corner Drug Co");
    expect(r.date).toBe("2026-11-28");
    expect(r.items.map((i) => i.name)).toEqual(["Childrens Ibuprofen 4oz", "Baby Wipes 72ct", "Gum"]);
    expect(r.total).toBe(13.9);
    expect(JSON.stringify(r)).not.toMatch(/5521|A0000|51A9C2/);
  });

  it("spots card numbers in every common format", () => {
    for (const line of ["4111 1111 1111 1111", "4111-1111-1111-1111", "XXXXXXXXXXXX1234", "**** **** **** 1234", "Acct: ****1234", "DEBIT  45.10", "Card ending in 1234"]) {
      expect(isPaymentLine(line), line).toBe(true);
    }
    expect(isPaymentLine("BANANAS 1.42")).toBe(false);
    expect(scrubCardNumbers("note 4111 1111 1111 1111 end")).toBe("note [removed]end");
  });

  it("reads common date formats", () => {
    expect(findDate("12/04/26 10:15")).toBe("2026-12-04");
    expect(findDate("2026-01-09")).toBe("2026-01-09");
    expect(findDate("Dec 3, 2026")).toBe("2026-12-03");
    expect(findDate("13/45/2026")).toBeNull();
  });

  it("copes with text that isn't a receipt", () => {
    const r = parseReceipt("hello\nworld");
    expect(r.items).toEqual([]);
    expect(r.date).toBeNull();
  });
});

describe("recall matching", () => {
  it("keeps the words worth searching", () => {
    expect(keywords("Whole Milk 1 Gal")).toEqual(["whole", "milk"]);
    expect(keywords("Paper Towels 6pk")).toEqual(["paper", "towels"]);
    expect(keywords("12 oz")).toEqual([]);
  });

  it("requires every word, at word starts, and allows plurals", () => {
    expect(mentionsAll("DREO Space Heaters, model DR-HSH015", ["dreo", "space", "heater"])).toBe(true);
    expect(mentionsAll("Great Value Organic Blueberries", ["organic", "blueberries"])).toBe(true);
    expect(mentionsAll("Spinach dip", ["pin"])).toBe(false);
  });

  it("uses only the product name from an FDA description", () => {
    expect(productName("PUMPKIN SPICE NO BAKE COOKIE NET WT 3.5 oz. INGREDIENTS: WHOLE GRAIN OATS, MILK")).toBe("PUMPKIN SPICE NO BAKE COOKIE");
    expect(productName("Great Value Organic Blueberries, Net Wt 10 OZ")).toBe("Great Value Organic Blueberries");
  });
});

describe("alerts", () => {
  it("puts recalls first, then returns closing within a week", () => {
    const alerts = deriveAlerts([
      purchase({ id: "a", purchasedOn: addDays(TODAY, -27) }),
      purchase({ id: "b", recalls: { i1: [recall] } }),
    ], TODAY);
    expect(alerts.map((a) => [a.purchaseId, a.kind])).toEqual([["b", "recall"], ["a", "return"]]);
    expect(alerts[1].title).toBe("3 days left to return items from Shop");
  });

  it("stays quiet when nothing is due", () => {
    expect(deriveAlerts([purchase()], TODAY)).toEqual([]);
    expect(deriveAlerts([purchase({ purchasedOn: addDays(TODAY, -40) })], TODAY)).toEqual([]);
  });
});

describe("claim message", () => {
  it("names the recall and the purchase", () => {
    const p = purchase();
    const d = draftClaim(p, p.items[0], "recall", recall);
    expect(d.body).toContain("CPSC recall 27-001");
    expect(d.body).toContain("$20.00");
    expect(d.body).toContain("Please let me know the next steps");
  });
});

describe("dates", () => {
  it("does month and day math", () => {
    expect(addDays("2026-01-30", 3)).toBe("2026-02-02");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(daysBetween(TODAY, "2026-12-01")).toBe(-10);
  });
});

describe("storage", () => {
  it("starts empty and ignores broken data", () => {
    expect(parseStored(null)).toEqual([]);
    expect(parseStored("{not json")).toEqual([]);
    expect(parseStored('[{"id":1}]')).toEqual([]);
    expect(parseStored(JSON.stringify([purchase()]))).toHaveLength(1);
  });
});
