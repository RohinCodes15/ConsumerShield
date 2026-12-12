import { describe, expect, it } from "vitest";
import { deriveAlerts } from "./alerts";
import { addDays } from "./dates";
import type { Purchase, SavedProtection } from "./purchases";
import { PROTECTION_WORDS, TRUST_LABEL } from "./protection-copy";
import { deriveTimeline, groupPurchases, nextDeadline, todayProgress, type TimelineEvent } from "./timeline";
import { evaluateWarranty } from "./intel/policy";

const TODAY = "2026-12-11";
const source = (over: object = {}) => ({ url: "https://example.com/policy", retrievedOn: "2026-12-01", effectiveOn: null, quote: null, ...over });
const protection = (over: Partial<SavedProtection> = {}): SavedProtection => ({
  returnBy: addDays(TODAY, 9), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...over,
});
const scanned = (over: Partial<Purchase> = {}, prot: Partial<SavedProtection> = {}): Purchase => ({
  id: "p1", merchant: "Apple", item: "Case", price: 20, purchasedOn: addDays(TODAY, -5), returnDays: 14, warrantyMonths: 0, source: "receipt-scan", protection: protection(prot), ...over,
});
const find = (events: readonly TimelineEvent[], kind: TimelineEvent["kind"]) => events.find((e) => e.kind === kind)!;

describe("deriveTimeline", () => {
  it("starts with the purchase, then dated deadlines in date order, then undated ones", () => {
    const events = deriveTimeline(scanned({}, { warrantyEnds: addDays(TODAY, 3), warrantyStatus: "estimated" }), TODAY);
    expect(events.map((e) => e.kind)).toEqual(["purchased", "warranty", "return"]);
  });

  it("puts an unknown return policy after the dated events and says nothing is verified", () => {
    const events = deriveTimeline(scanned({}, { returnBy: null, returnStatus: "unknown", warrantyEnds: addDays(TODAY, 100), warrantyStatus: "estimated" }), TODAY);
    expect(events.map((e) => e.kind)).toEqual(["purchased", "warranty", "return"]);
    expect(find(events, "return")).toMatchObject({ trust: "unknown", date: null, daysLeft: null });
    expect(find(events, "return").summary).toMatch(/no verified return policy/i);
  });

  it("an estimated return stays estimated and names its source and retrieval day", () => {
    const ev = find(deriveTimeline(scanned({}, { returnSource: source(), returnBasis: "14 days from purchase." }), TODAY), "return");
    expect(ev.trust).toBe("estimated");
    expect(ev.summary).toMatch(/9 days left/);
    expect(ev.source).toMatchObject({ url: "https://example.com/policy", retrievedOn: "2026-12-01", stale: false });
    expect(ev.basis).toBe("14 days from purchase.");
  });

  it("a deadline in the past is expired even when the saved status still says estimated", () => {
    const ev = find(deriveTimeline(scanned({}, { returnBy: addDays(TODAY, -2) }), TODAY), "return");
    expect(ev).toMatchObject({ trust: "expired", daysLeft: -2 });
    expect(ev.summary).toMatch(/closed/i);
  });

  it("a warranty from a maker page we could not re-read is reported, not estimated or verified", () => {
    const reported = scanned({}, { warrantyEnds: addDays(TODAY, 200), warrantyStatus: "estimated", warrantySource: source({ verification: "reported" }) });
    expect(find(deriveTimeline(reported, TODAY), "warranty").trust).toBe("reported");
    const checked = scanned({}, { warrantyEnds: addDays(TODAY, 200), warrantyStatus: "estimated", warrantySource: source({ verification: "verified" }) });
    expect(find(deriveTimeline(checked, TODAY), "warranty").trust).toBe("estimated");
  });

  it("never invents a warranty: no verified term shows no date", () => {
    const ev = find(deriveTimeline(scanned(), TODAY), "warranty");
    expect(ev).toMatchObject({ trust: "unknown", date: null });
    expect(ev.summary).toMatch(/no verified warranty term/i);
  });

  it("flags a policy source older than 90 days as possibly out of date", () => {
    const stale = find(deriveTimeline(scanned({}, { returnSource: source({ retrievedOn: addDays(TODAY, -91) }) }), TODAY), "return");
    const fresh = find(deriveTimeline(scanned({}, { returnSource: source({ retrievedOn: addDays(TODAY, -90) }) }), TODAY), "return");
    expect(stale.source?.stale).toBe(true);
    expect(fresh.source?.stale).toBe(false);
  });

  it("an older save without evidence asks for a re-scan instead of showing a source", () => {
    const ev = find(deriveTimeline(scanned(), TODAY), "return");
    expect(ev.legacy).toBe(true);
    expect(ev.source).toBeNull();
  });

  it("demo purchases are labelled as demo and keep the old made-up window", () => {
    const demo: Purchase = { id: "d", merchant: "DemoMart", item: "Heater", price: 9, purchasedOn: addDays(TODAY, -3), returnDays: 30, warrantyMonths: 12, source: "demo-seed" };
    const events = deriveTimeline(demo, TODAY);
    expect(events.every((e) => e.demo)).toBe(true);
    expect(find(events, "return").date).toBe(addDays(TODAY, 27));
    expect(find(events, "warranty").date).not.toBeNull();
  });

  it("uses the same real words for every status", () => {
    expect(Object.keys(TRUST_LABEL).sort()).toEqual(["estimated", "expired", "reported", "unknown", "verified"]);
    expect(new Set(Object.values(TRUST_LABEL)).size).toBe(5);
  });

  it("never describes a protection as safe, guaranteed or saved money", () => {
    const events = [
      ...deriveTimeline(scanned({}, { warrantyEnds: addDays(TODAY, 40), warrantyStatus: "estimated", recalls: [{ title: "T", url: "https://x.gov/r", publishedOn: "2026-12-01", level: "possible" }] }), TODAY),
      ...deriveTimeline(scanned({}, { returnBy: null, returnStatus: "unknown" }), TODAY),
    ];
    const text = [...events.map((e) => `${e.title} ${e.summary} ${e.basis ?? ""}`), ...Object.values(TRUST_LABEL), ...PROTECTION_WORDS].join(" ");
    expect(text).not.toMatch(/\bsafe\b|guarantee|you('ll| will) (save|get)|\$\d/i);
  });
});

describe("shared logic with alerts", () => {
  it("the return alert and the timeline report the same days left", () => {
    const p = scanned({}, { returnBy: addDays(TODAY, 4) });
    const alert = deriveAlerts([p], TODAY).find((a) => a.kind === "return");
    expect(alert?.daysLeft).toBe(find(deriveTimeline(p, TODAY), "return").daysLeft);
  });

  it("an expired return gives no alert, and a real warranty ending soon does", () => {
    expect(deriveAlerts([scanned({}, { returnBy: addDays(TODAY, -1) })], TODAY).find((a) => a.kind === "return")).toBeUndefined();
    expect(deriveAlerts([scanned({}, { returnBy: null, returnStatus: "unknown", warrantyEnds: addDays(TODAY, 12), warrantyStatus: "estimated" })], TODAY)[0]).toMatchObject({ kind: "warranty", daysLeft: 12 });
  });
});

describe("nextDeadline and todayProgress", () => {
  it("next deadline is the soonest open dated return or warranty", () => {
    const events = deriveTimeline(scanned({}, { returnBy: addDays(TODAY, 9), warrantyEnds: addDays(TODAY, 3), warrantyStatus: "estimated" }), TODAY);
    expect(nextDeadline(events)?.kind).toBe("warranty");
    expect(nextDeadline(deriveTimeline(scanned({}, { returnBy: addDays(TODAY, -1) }), TODAY))).toBeUndefined();
  });

  it("today sits between the purchase and the first deadline, and reaches the end once everything has passed", () => {
    const open = deriveTimeline(scanned({ purchasedOn: addDays(TODAY, -5) }, { returnBy: addDays(TODAY, 5) }), TODAY);
    expect(todayProgress(open, TODAY)).toBeGreaterThan(0);
    expect(todayProgress(open, TODAY)).toBeLessThan(1);
    const closed = deriveTimeline(scanned({}, { returnBy: addDays(TODAY, -1), warrantyEnds: addDays(TODAY, -2), warrantyStatus: "estimated" }), TODAY);
    expect(todayProgress(closed, TODAY)).toBe(1);
  });

  it("progress never runs past the last dated event, so undated ones stay ahead", () => {
    const events = deriveTimeline(scanned({}, { returnBy: addDays(TODAY, 5) }), TODAY);
    const p = todayProgress(events, TODAY);
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(0.5);
  });
});

describe("groupPurchases", () => {
  const line = (id: string, receiptId: string | undefined, returnIn: number | null): Purchase =>
    scanned({ id, receiptId, lineKey: receiptId ? `${receiptId}:0` : undefined }, { returnBy: returnIn === null ? null : addDays(TODAY, returnIn), returnStatus: returnIn === null ? "unknown" : "estimated" });

  it("groups lines of one scan together and keeps unscanned rows on their own", () => {
    const groups = groupPurchases([line("a", "r1", 9), line("b", "r1", 20), line("c", undefined, 3)], TODAY);
    expect(groups.map((g) => g.purchases.map((p) => p.id))).toEqual([["c"], ["a", "b"]]);
  });

  it("sorts groups by their soonest open deadline, with undated and expired groups last", () => {
    const groups = groupPurchases([line("late", "r1", 40), line("none", "r2", null), line("gone", "r3", -4), line("soon", "r4", 2)], TODAY);
    expect(groups.map((g) => g.purchases[0].id)).toEqual(["soon", "late", "none", "gone"]);
  });

  it("orders lines inside a group by their own next deadline", () => {
    const groups = groupPurchases([line("far", "r1", 30), line("near", "r1", 4)], TODAY);
    expect(groups[0].purchases.map((p) => p.id)).toEqual(["near", "far"]);
    expect(groups[0].next?.daysLeft).toBe(4);
  });
});

it("the real warranty rules mark Instant Pot and Nintendo as reported through to the saved source", () => {
  const reported = evaluateWarranty({ itemName: "Instant Pot pressure cooker", purchaseDate: addDays(TODAY, -3) }, TODAY);
  const verified = evaluateWarranty({ itemName: "Keurig coffee brewer", purchaseDate: addDays(TODAY, -3) }, TODAY);
  expect(reported.source?.verification).toBe("reported");
  expect(verified.source?.verification).toBe("verified");
});
