import { describe, expect, it } from "vitest";
import type { Purchase } from "./purchases";
import { hasDemoRows, parseNext, savedReceipt } from "./handoff";

const row = (over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "Apple", item: "Case", price: 20, purchasedOn: "2026-12-06", returnDays: 14, warrantyMonths: 0, source: "receipt-scan", ...over,
});

describe("savedReceipt", () => {
  const rows = [row({ id: "a", receiptId: "r1" }), row({ id: "b", receiptId: "r1", item: "Cable" }), row({ id: "c", receiptId: "r2", merchant: "Target" })];

  it("names the store, counts the lines and points at the first one", () => {
    expect(savedReceipt(rows, "r1")).toEqual({ receiptId: "r1", merchant: "Apple", count: 2, firstId: "a", claimTarget: null });
  });
  it("never opens a recall claim, because a recall may rest on a possible match", () => {
    const claim = (kind: "return" | "recall") => ({ kind }) as never;
    const withClaims = [row({ id: "a", receiptId: "r9", protection: { claims: [claim("recall"), claim("return")] } as never }), row({ id: "b", receiptId: "r9" })];
    expect(savedReceipt(withClaims, "r9")?.claimTarget).toEqual({ purchaseId: "a", reason: "return" });
    const onlyRecall = [row({ id: "a", receiptId: "r8", protection: { claims: [claim("recall")] } as never })];
    expect(savedReceipt(onlyRecall, "r8")?.claimTarget).toBeNull();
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

describe("parseNext", () => {
  it("accepts only the two known destinations", () => {
    expect(parseNext("claim")).toBe("claim");
    expect(parseNext("radar")).toBe("radar");
    for (const bad of [null, "", "CLAIM", "claim ", "//evil.example", "javascript:alert(1)"]) expect(parseNext(bad)).toBeNull();
  });
});

describe("savedReceipt claim target", () => {
  const withClaim = row({ id: "b", receiptId: "r1", protection: { returnBy: "2026-12-20", returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok",
    claims: [{ kind: "return", eligibility: "possible", deadline: "2026-12-20", sources: [], steps: [], documents: [], basis: "", caveats: [], item: null }] } as never });
  it("points at the first saved line that has claim guidance, in that guidance's own kind", () => {
    const saved = savedReceipt([row({ id: "a", receiptId: "r1" }), withClaim], "r1");
    expect(saved?.claimTarget).toEqual({ purchaseId: "b", reason: "return" });
  });
  it("is null when no saved line has claim guidance", () => {
    expect(savedReceipt([row({ id: "a", receiptId: "r1" })], "r1")?.claimTarget).toBeNull();
  });
});
