import { describe, expect, it } from "vitest";
import { evaluateReturn, merchantMatchesAlias } from "./policy";

const TODAY = "2026-12-11";
const returnFor = (merchant: string) => evaluateReturn({ merchant, purchaseDate: "2026-12-05", itemNames: ["USB-C CABLE"], printedReturnDays: null }, TODAY);

describe("merchantMatchesAlias", () => {
  it("matches the exact alias", () => expect(merchantMatchesAlias("apple store", "apple store")).toBe(true));
  it("matches a final word cut short by up to two letters", () => {
    expect(merchantMatchesAlias("apple stor", "apple store")).toBe(true);
    expect(merchantMatchesAlias("instant pot", "instant pot")).toBe(true);
  });
  it("does not match when too much is missing or the word differs", () => {
    expect(merchantMatchesAlias("apple sto", "apple store")).toBe(false);
    expect(merchantMatchesAlias("apple stork", "apple store")).toBe(false);
    expect(merchantMatchesAlias("apple market", "apple store")).toBe(false);
  });
  it("does not match across a different word count or a changed leading word", () => {
    expect(merchantMatchesAlias("apple", "apple store")).toBe(false);
    expect(merchantMatchesAlias("pineapple stor", "apple store")).toBe(false);
    expect(merchantMatchesAlias("apple store downtown", "apple store")).toBe(false);
  });
  it("never treats a single truncated word as a match", () => expect(merchantMatchesAlias("appl", "apple")).toBe(false));
});

describe("evaluateReturn with truncated merchant names", () => {
  it("gives an estimate for a truncated Apple Store name, with the official source", () => {
    const result = returnFor("APPLE STOR");
    expect(result.status).toBe("estimated");
    expect(result.source?.url).toMatch(/^https:\/\//);
  });
  it("stays unknown for look-alike stores", () => {
    for (const name of ["Apple Market", "Pineapple Store", "APPLE STO", "Applebee's"]) expect(returnFor(name).status).toBe("unknown");
  });
});
