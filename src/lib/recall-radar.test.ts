import { describe, expect, it } from "vitest";
import type { ProtectionResponse } from "./intel/claims";
import type { ApiResult } from "./intel/schema";
import { RECALL_STATE_LABEL, RECALL_WORDS, RECHECK_SCOPE_NOTE } from "./protection-copy";
import type { Purchase, SavedProtection } from "./purchases";
import { effectiveLevel, interpretRecheck, noMatchLine, radarState, radarSummary, recheckReceipt, sortByUrgency, type SavedRecall } from "./recall-radar";
import { normalizePurchase } from "./storage";

const TODAY = "2026-12-11";
const recall = (over: Partial<SavedRecall> = {}): SavedRecall => ({ title: "Lamp recall", url: "https://www.cpsc.gov/Recalls/2026/1", publishedOn: "2026-11-01", level: "possible", source: "cpsc", noticeId: "26-001", ...over });
const protection = (over: Partial<SavedProtection> = {}): SavedProtection => ({
  returnBy: null, returnStatus: "unknown", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", recallCheckedOn: "2026-12-01", recallSources: ["CPSC"], recallPartial: false, ...over,
});
const scanned = (over: Partial<SavedProtection> = {}, p: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "Instant Store", item: "Desk Lamp", price: 35.5, purchasedOn: "2026-11-29", returnDays: 0, warrantyMonths: 0, source: "receipt-scan", protection: protection(over), ...p,
});

describe("radarState", () => {
  it("is demo for demo rows and unchecked for a scan with no recall evidence", () => {
    expect(radarState({ ...scanned(), source: "demo-seed", protection: undefined })).toBe("demo");
    expect(radarState({ ...scanned(), protection: undefined })).toBe("unchecked");
  });
  it("only a CPSC match on the receipt's model counts as listed", () => {
    expect(radarState(scanned({ recalls: [recall({ level: "listed" })] }))).toBe("listed");
    expect(radarState(scanned({ recalls: [recall({ level: "possible" })] }))).toBe("possible");
  });
  it("an FDA match is never more than possible, even if saved as listed", () => {
    const fda = recall({ source: "fda", level: "listed", url: "https://www.accessdata.fda.gov/scripts/ires/index.cfm" });
    expect(effectiveLevel(fda)).toBe("possible");
    expect(radarState(scanned({ recalls: [fda] }))).toBe("possible");
  });
  it("no match is 'none' only when every source answered; otherwise incomplete, unavailable or skipped", () => {
    expect(radarState(scanned())).toBe("none");
    expect(radarState(scanned({ recallPartial: true }))).toBe("incomplete");
    expect(radarState(scanned({ recallCheck: "unavailable" }))).toBe("unavailable");
    expect(radarState(scanned({ recallCheck: "skipped" }))).toBe("skipped");
  });
  it("a match outranks an incomplete check", () => {
    expect(radarState(scanned({ recallPartial: true, recalls: [recall()] }))).toBe("possible");
  });
});

describe("honest wording", () => {
  it("names the sources actually searched and the day, and never calls the product safe", () => {
    const line = noMatchLine(scanned({ recallSources: ["CPSC"], recallCheckedOn: "2026-12-01" }));
    expect(line).toContain("CPSC");
    expect(line).not.toContain("FDA");
    expect(line).toContain("Dec 1, 2026");
    expect(line).toMatch(/not a safety result/i);
  });
  it("an older save without sources or a date does not invent either", () => {
    const line = noMatchLine(scanned({ recallSources: undefined, recallCheckedOn: undefined }));
    expect(line).not.toMatch(/CPSC|FDA|\d{4}/);
  });
  it("lists both sources when both were searched", () => {
    expect(noMatchLine(scanned({ recallSources: ["CPSC", "FDA food"] }))).toMatch(/CPSC and FDA/);
  });
  it("no word in the recall copy says safe, recalled, affected, watching or promises money", () => {
    const text = [...Object.values(RECALL_STATE_LABEL), ...RECALL_WORDS].join(" ").replace(/not a safety result/gi, "");
    expect(text).not.toMatch(/\bsafe\b|\brecalled\b|\baffected\b|we'?re watching|monitor|you('ll| will) (get|save)|\$\d/i);
  });
  it("every state has its own label", () => {
    expect(new Set(Object.values(RECALL_STATE_LABEL)).size).toBe(Object.keys(RECALL_STATE_LABEL).length);
  });
});

it("the scope note does not claim identifiers are dropped, and still promises nothing is removed", () => {
  expect(RECHECK_SCOPE_NOTE).not.toMatch(/not kept/i);
  expect(RECHECK_SCOPE_NOTE).toMatch(/earlier matches stay on file/i);
});

describe("summary and order", () => {
  const rows = [
    scanned({}, { id: "none" }),
    scanned({ recalls: [recall()] }, { id: "possible" }),
    scanned({ recalls: [recall({ level: "listed" })] }, { id: "listed" }),
    scanned({ recallCheck: "unavailable" }, { id: "down" }),
    { ...scanned(), id: "demo", source: "demo-seed" as const, protection: undefined },
  ];
  it("counts each state", () => {
    expect(radarSummary(rows)).toMatchObject({ listed: 1, possible: 1, none: 1, unavailable: 1, demo: 1 });
  });
  it("orders listed, possible, then checks that failed, then no match", () => {
    expect(sortByUrgency(rows).map((p) => p.id)).toEqual(["listed", "possible", "down", "none", "demo"]);
  });
});

describe("recheckReceipt", () => {
  it("builds a one-line receipt from saved facts only, with no receipt text", () => {
    const r = recheckReceipt(scanned());
    expect(r).toMatchObject({ merchant: "Instant Store", purchaseDate: "2026-11-29", extractor: "manual" });
    expect(r.items).toEqual([{ name: "Desk Lamp", quantity: 1, totalCents: 3550 }]);
  });
  it("sends the saved model and barcode so a re-check can match as precisely as the first scan", () => {
    const r = recheckReceipt(scanned({}, { model: "DPC-6", upc: "012345678905" }));
    expect(r.items[0]).toMatchObject({ name: "Desk Lamp", model: "DPC-6", upc: "012345678905" });
  });
  it("an older save with neither still re-checks by name", () => {
    expect(recheckReceipt(scanned()).items[0]).not.toHaveProperty("model");
  });
});

describe("interpretRecheck", () => {
  const ok = (recallResult: unknown): ApiResult<ProtectionResponse> => ({ ok: true, data: { items: [{ name: "Desk Lamp", recall: recallResult }] } as unknown as ProtectionResponse });
  const notice = (over: object = {}) => ({ source: "cpsc", id: "26-009", title: "New lamp recall", url: "https://www.cpsc.gov/Recalls/2026/9", publishedOn: "2026-12-05", hazard: "Fire hazard", remedy: "Repair", productNames: [], firms: [], text: "", upcs: [], codeInfo: null, ...over });
  const match = (level: string, n = notice()) => ({ notice: n, level, score: 0.6, evidence: ["Product name matches"] });

  it("a clean answer updates the date, the sources and the partial flag", () => {
    const out = interpretRecheck(protection(), ok({ status: "ok", matches: [], checked: ["CPSC", "FDA food"], partial: false }), TODAY);
    expect(out).toMatchObject({ kind: "done", found: 0 });
    if (out.kind === "done") expect(out.protection).toMatchObject({ recallCheckedOn: TODAY, recallSources: ["CPSC", "FDA food"], recallPartial: false, recallCheck: "ok" });
  });

  it("new notices are added with their hazard, remedy and why they matched", () => {
    const out = interpretRecheck(protection(), ok({ status: "ok", matches: [match("possible")], checked: ["CPSC"], partial: false }), TODAY);
    if (out.kind !== "done") throw new Error("expected done");
    expect(out.protection.recalls[0]).toMatchObject({ noticeId: "26-009", hazard: "Fire hazard", remedy: "Repair", evidence: ["Product name matches"] });
    expect(out.found).toBe(1);
  });

  it("a re-check by name never drops a notice the receipt's model matched on the first scan", () => {
    const first = protection({ recalls: [recall({ level: "listed", noticeId: "26-001" })] });
    const out = interpretRecheck(first, ok({ status: "ok", matches: [], checked: ["CPSC"], partial: false }), TODAY);
    if (out.kind !== "done") throw new Error("expected done");
    expect(out.protection.recalls).toHaveLength(1);
    expect(out.protection.recalls[0]).toMatchObject({ noticeId: "26-001", level: "listed" });
  });

  it("the same notice found again is kept once, at its strongest level", () => {
    const first = protection({ recalls: [recall({ level: "listed", noticeId: "26-009", url: "https://www.cpsc.gov/Recalls/2026/9" })] });
    const out = interpretRecheck(first, ok({ status: "ok", matches: [match("possible")], checked: ["CPSC"], partial: false }), TODAY);
    if (out.kind !== "done") throw new Error("expected done");
    expect(out.protection.recalls).toHaveLength(1);
    expect(out.protection.recalls[0].level).toBe("listed");
  });

  it("an unavailable, skipped or failed re-check changes nothing that was saved", () => {
    for (const answer of [{ status: "unavailable", reason: "x" }, { status: "skipped", reason: "short" }]) {
      const out = interpretRecheck(protection({ recalls: [recall()] }), ok(answer), TODAY);
      expect(out.kind).toBe("unavailable");
      expect(out).not.toHaveProperty("protection");
    }
  });

  it("a rate limit and a server error are reported as such, with the server's own message", () => {
    expect(interpretRecheck(protection(), { ok: false, code: "rate-limited", message: "Too many checks. Wait 12 seconds and try again." }, TODAY)).toEqual({ kind: "rate-limited", message: "Too many checks. Wait 12 seconds and try again." });
    expect(interpretRecheck(protection(), { ok: false, code: "internal", message: "We could not reach the server." }, TODAY)).toMatchObject({ kind: "error" });
  });

  it("the merged record still passes storage validation and keeps the notice cap", () => {
    const many = Array.from({ length: 9 }, (_, i) => match("possible", notice({ id: `n-${i}`, url: `https://www.cpsc.gov/Recalls/2026/${i}` })));
    const out = interpretRecheck(protection(), ok({ status: "ok", matches: many, checked: ["CPSC"], partial: false }), TODAY);
    if (out.kind !== "done") throw new Error("expected done");
    expect(out.protection.recalls.length).toBeLessThanOrEqual(5);
    expect(normalizePurchase(JSON.parse(JSON.stringify(scanned({}, { protection: out.protection }))))).not.toBeNull();
  });
});
