import { describe, expect, it } from "vitest";
import { KEY_QUARANTINE, KEY_V1, KEY_V2, loadPurchases, writePurchases, type StorageLike } from "./storage-migrate";
import { withDemoReset } from "./storage";
import type { Purchase } from "./purchases";

interface FakeOptions { readonly failSet?: (key: string) => boolean; readonly failGet?: boolean }
function fakeStorage(initial: Record<string, string> = {}, options: FakeOptions = {}) {
  const data = new Map(Object.entries(initial));
  const writes: string[] = [];
  const storage: StorageLike = {
    getItem: (key) => { if (options.failGet) throw new Error("storage denied"); return data.get(key) ?? null; },
    setItem: (key, value) => { if (options.failSet?.(key)) throw new DOMException("full", "QuotaExceededError"); writes.push(key); data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
  };
  return { storage, data, writes };
}

const row = (id: string, extra: object = {}) => ({
  id, merchant: "Store", item: `Item ${id}`, price: 5, purchasedOn: "2026-12-01", returnDays: 14, warrantyMonths: 0, source: "receipt-scan", ...extra,
});
const seed = (): Purchase[] => [{ ...row("seed-1"), source: "demo-seed" } as Purchase];
const DRAFT = "Hello, I purchased Item from Store on 2026-12-01. Please confirm eligibility.";
const claim = { kind: "return", item: "Item c", eligibility: "possible", deadline: "2026-12-20", sources: ["https://example.com/returns"], documents: [], steps: [], draft: DRAFT };
const withClaim = (id: string) => row(id, { protection: { returnBy: "2026-12-15", returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", claims: [claim] } });
const stored = (data: Map<string, string>) => JSON.stringify([...data.entries()]);

describe("v1 to v2 migration", () => {
  it("keeps every valid row, sets aside invalid rows and removes v1 only after v2 is written", () => {
    const bad = { id: "bad", merchant: 42 };
    const { storage, data } = fakeStorage({ [KEY_V1]: JSON.stringify([row("a"), bad, row("b")]) });
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["a", "b"]);
    expect(result.notice).toMatch(/set aside/i);
    expect(JSON.parse(data.get(KEY_V2)!)).toMatchObject({ version: 2, purchases: [{ id: "a" }, { id: "b" }] });
    expect(JSON.parse(data.get(KEY_QUARANTINE)!).items[0].item).toEqual(bad);
    expect(data.has(KEY_V1)).toBe(false);
  });

  it("does not reseed or lose data when v1 is corrupt JSON; the raw text is set aside", () => {
    const { storage, data } = fakeStorage({ [KEY_V1]: "{not json" });
    const result = loadPurchases(storage, seed);
    expect(result.purchases).toEqual([]);
    expect(result.notice).toMatch(/couldn't be read|set aside/i);
    expect(JSON.parse(data.get(KEY_QUARANTINE)!).items[0].item).toBe("{not json");
  });

  it("an empty v1 list becomes an empty v2 list, not demo data", () => {
    const { storage } = fakeStorage({ [KEY_V1]: "[]" });
    expect(loadPurchases(storage, seed).purchases).toEqual([]);
  });

  it("leaves v1 untouched and keeps rows in memory when v2 cannot be written (quota)", () => {
    const original = JSON.stringify([row("a")]);
    const { storage, data } = fakeStorage({ [KEY_V1]: original }, { failSet: (key) => key === KEY_V2 });
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["a"]);
    expect(result.notice).toMatch(/couldn't save/i);
    expect(data.get(KEY_V1)).toBe(original);
    expect(data.has(KEY_V2)).toBe(false);
  });

  it("deletes nothing and refuses to write when invalid rows cannot be set aside", () => {
    const original = JSON.stringify([row("a"), { id: "bad" }]);
    const { storage, data } = fakeStorage({ [KEY_V1]: original }, { failSet: (key) => key === KEY_QUARANTINE });
    const result = loadPurchases(storage, seed);
    expect(result.writable).toBe(false);
    expect(data.get(KEY_V1)).toBe(original);
    expect(data.has(KEY_V2)).toBe(false);
  });

  it("strips saved claim drafts: no draft text remains anywhere in storage", () => {
    const { storage, data } = fakeStorage({ [KEY_V1]: JSON.stringify([withClaim("c"), { ...withClaim("bad"), price: -1 }]) });
    const result = loadPurchases(storage, seed);
    expect(result.purchases[0].protection?.claims?.[0]).not.toHaveProperty("draft");
    expect(stored(data)).not.toContain("Hello, I purchased");
    expect(stored(data)).not.toContain('\\"draft\\"');
  });
});

describe("v2 loading", () => {
  const envelope = (purchases: unknown[]) => JSON.stringify({ version: 2, purchases });

  it("loads valid v2 data without writing anything", () => {
    const { storage, writes } = fakeStorage({ [KEY_V2]: envelope([row("a")]) });
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["a"]);
    expect(result.notice).toBeNull();
    expect(writes).toEqual([]);
  });

  it("one invalid row no longer destroys the valid ones", () => {
    const { storage, data } = fakeStorage({ [KEY_V2]: envelope([row("a"), { id: "bad" }, row("b")]) });
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["a", "b"]);
    expect(JSON.parse(data.get(KEY_V2)!).purchases).toHaveLength(2);
    expect(JSON.parse(data.get(KEY_QUARANTINE)!).items).toHaveLength(1);
  });

  it("a corrupt v2 value is set aside whole, not overwritten with demo data", () => {
    const { storage, data } = fakeStorage({ [KEY_V2]: "[[[" });
    const result = loadPurchases(storage, seed);
    expect(result.purchases).toEqual([]);
    expect(JSON.parse(data.get(KEY_QUARANTINE)!).items[0].item).toBe("[[[");
  });

  it("keeps earlier quarantined entries when more are added", () => {
    const earlier = JSON.stringify({ items: [{ on: "2026-11-01", item: { id: "old" } }] });
    const { storage, data } = fakeStorage({ [KEY_V2]: envelope([{ id: "bad" }]), [KEY_QUARANTINE]: earlier });
    loadPurchases(storage, seed);
    expect(JSON.parse(data.get(KEY_QUARANTINE)!).items).toHaveLength(2);
  });
});

describe("first run and unavailable storage", () => {
  it("seeds demo data only when no saved data exists", () => {
    const { storage, data } = fakeStorage();
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["seed-1"]);
    expect(JSON.parse(data.get(KEY_V2)!).purchases).toHaveLength(1);
  });

  it("does not throw when storage is blocked; data stays in memory with a notice", () => {
    const { storage } = fakeStorage({}, { failGet: true });
    const result = loadPurchases(storage, seed);
    expect(result.purchases.map((p) => p.id)).toEqual(["seed-1"]);
    expect(result.writable).toBe(false);
    expect(result.notice).toMatch(/blocking|couldn't save/i);
  });
});

describe("writePurchases and demo reset", () => {
  it("reports a quota failure instead of throwing and leaves the stored value alone", () => {
    const { storage, data } = fakeStorage({ [KEY_V2]: "previous" }, { failSet: () => true });
    expect(writePurchases(storage, [])).toEqual({ ok: false });
    expect(data.get(KEY_V2)).toBe("previous");
  });

  it("reset replaces demo rows and keeps rows from real receipt scans", () => {
    const real = row("real") as Purchase;
    const sample = { ...row("sample"), source: "sample-scan" } as Purchase;
    const oldSeed = { ...row("seed-1"), source: "demo-seed" } as Purchase;
    const next = { ...row("seed-1"), source: "demo-seed", item: "Fresh" } as Purchase;
    const result = withDemoReset([oldSeed, real, sample], [next]);
    expect(result.map((p) => p.id)).toEqual(["real", "seed-1"]);
    expect(result.find((p) => p.id === "seed-1")?.item).toBe("Fresh");
  });
});
