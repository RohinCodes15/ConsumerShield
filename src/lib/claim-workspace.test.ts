import { describe, expect, it } from "vitest";
import type { SavedClaim } from "./intel/claims";
import { buildDraft, buildWorkspace, cleanDetail, type ClaimDetails } from "./claim-workspace";
import type { Purchase, SavedProtection } from "./purchases";

const NONE: ClaimDetails = { reference: "", identifiers: "", problem: "" };
const SOURCE = { url: "https://www.apple.com/shop/help/returns_refund", verification: "verified" as const, retrievedOn: "2026-12-01", effectiveOn: null, quote: "Most items can be returned within 14 days." };
const claim = (over: Partial<SavedClaim> = {}): SavedClaim => ({
  kind: "return", item: "Apple case", eligibility: "possible", deadline: "2026-12-20", sources: [SOURCE.url],
  documents: ["Receipt or proof of purchase", "Product model and serial number", "Photos and a description of the issue"],
  steps: ["14 days from purchase.", "Opened electronics can be refused.", "Confirm the exact product.", "Keep a copy."], stepOrigins: ["source", "source", "ours", "ours"], ...over,
});
const protection = (over: Partial<SavedProtection> = {}): SavedProtection => ({
  returnBy: "2026-12-20", returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", returnSource: SOURCE, ...over,
});
const purchase = (prot: Partial<SavedProtection> = {}, over: Partial<Purchase> = {}): Purchase => ({
  id: "p1", merchant: "Apple", item: "Apple case", price: 49, purchasedOn: "2026-12-06", returnDays: 14, warrantyMonths: 0, source: "receipt-scan", protection: protection(prot), ...over,
});
const TODAY = "2026-12-11";
const values = (ws: ReturnType<typeof buildWorkspace>) => ws.known.map((k) => `${k.label}: ${k.value}`);

describe("on file versus you bring", () => {
  const ws = buildWorkspace(purchase(), claim(), TODAY);
  it("on-file facts come from the saved purchase, each with where it came from", () => {
    expect(values(ws)).toEqual(expect.arrayContaining(["Store: Apple", "Item: Apple case", "Purchase date: Dec 6, 2026"]));
    expect(ws.known.every((k) => k.from === "receipt" || k.from === "official")).toBe(true);
  });
  it("what the user must provide is exactly the claim's document list, and none of it is also on file", () => {
    expect(ws.needed.map((n) => n.label)).toEqual(claim().documents);
    const known = values(ws).join(" ").toLowerCase();
    for (const n of ws.needed) expect(known).not.toContain(n.label.toLowerCase());
  });
  it("says plainly that the receipt itself is not stored", () => {
    expect(ws.needed[0].hint).toMatch(/not stored/i);
  });
  it("labels what we worked out ourselves as ours, not as the official source", () => {
    const notice = { title: "Apple recalls cases", url: "https://www.cpsc.gov/Recalls/2026/t", publishedOn: "2026-12-01", level: "possible" as const, source: "cpsc" as const, noticeId: "26-001" };
    const recall = buildWorkspace(purchase({ recalls: [notice] }), claim({ kind: "recall", deadline: null, sources: [notice.url] }), TODAY);
    expect(recall.known.find((k) => k.label === "Match")?.from).toBe("ours");
    const unknown = buildWorkspace(purchase({ returnBy: null, returnStatus: "unknown", returnSource: undefined }), claim({ eligibility: "missing-information", deadline: null, sources: [] }), TODAY);
    expect(unknown.known.find((k) => k.label === "Window")).toMatchObject({ value: "No verified date", from: "ours" });
    expect(ws.known.find((k) => k.label === "Window")?.from).toBe("official");
  });
  it("shows the saved status word beside the window", () => {
    expect(values(ws).join(" ")).toMatch(/Window: .*Estimated/);
  });
});

describe("eligibility tone", () => {
  it("open: possible, an estimate, never a confirmation", () => {
    const ws = buildWorkspace(purchase(), claim(), TODAY);
    expect(ws.tone).toBe("open");
    expect(ws.headline).toBe("Possibly eligible. This is an estimate, not a confirmation.");
    expect(ws.deadline).toBe("2026-12-20");
  });
  it("expired: says the window appears to have passed and does not call it eligible", () => {
    const ws = buildWorkspace(purchase({ returnBy: "2026-12-01" }), claim({ eligibility: "expired", deadline: "2026-12-01" }), TODAY);
    expect(ws.tone).toBe("expired");
    expect(ws.headline).toMatch(/appears to have passed/);
    expect(ws.headline).not.toMatch(/eligible/i);
    expect(values(ws).join(" ")).toMatch(/Window: .*Expired/);
  });
  it("unknown: no date is shown or implied", () => {
    const ws = buildWorkspace(purchase({ returnBy: null, returnStatus: "unknown", returnSource: undefined }), claim({ eligibility: "missing-information", deadline: null, sources: [], stepOrigins: ["ours", "ours", "ours", "ours"] }), TODAY);
    expect(ws.tone).toBe("unknown");
    expect(ws.headline).toMatch(/Not enough verified information/);
    expect(ws.deadline).toBeNull();
    expect(values(ws).join(" ")).toMatch(/Window: No verified date/);
    expect(JSON.stringify(ws)).not.toMatch(/\b20\d\d-\d\d-\d\d\b.*deadline/i);
  });
  it("unknown never shows a date, even when a printed-receipt deadline was saved", () => {
    const ws = buildWorkspace(purchase(), claim({ eligibility: "missing-information", deadline: "2026-12-20" }), TODAY);
    expect(ws.detail).toBe("");
    expect(ws.deadline).toBeNull();
  });
  it("a recall claim is a possible match, never a statement that the unit is affected", () => {
    const notice = { title: "Apple recalls cases", url: "https://www.cpsc.gov/Recalls/2026/t", publishedOn: "2026-12-01", level: "possible" as const, source: "cpsc" as const, noticeId: "26-001", hazard: "Fire", remedy: "Repair" };
    const ws = buildWorkspace(purchase({ recalls: [notice] }), claim({ kind: "recall", deadline: null, sources: [notice.url], stepOrigins: ["ours", "source", "ours", "ours"] }), TODAY);
    expect(ws.headline).toMatch(/estimate/);
    expect(ws.headline).toMatch(/not a confirmation/);
    expect(values(ws)).toEqual(expect.arrayContaining(["Notice: Apple recalls cases (CPSC 26-001, published Dec 1, 2026)", "Match: Possible match, not confirmed", "Hazard (from the notice): Fire", "Remedy (from the notice): Repair"]));
    expect(ws.known.filter((k) => k.label.includes("from the notice")).every((k) => k.from === "official")).toBe(true);
  });
  it("when several FDA notices share the generic search link, no notice's details are guessed", () => {
    const fda = (id: string, hazard: string) => ({ title: `Granola ${id}`, url: "https://www.accessdata.fda.gov/scripts/ires/index.cfm", publishedOn: "2026-12-01", level: "possible" as const, source: "fda" as const, noticeId: id, hazard });
    const ws = buildWorkspace(purchase({ recalls: [fda("F-1", "Allergen"), fda("F-2", "Metal")] }), claim({ kind: "recall", deadline: null, sources: ["https://www.accessdata.fda.gov/scripts/ires/index.cfm"] }), TODAY);
    expect(ws.known.some((k) => /Hazard|Notice|Match/.test(k.label))).toBe(false);
  });
  it("an FDA notice is only ever a possible match, even if saved as listed", () => {
    const notice = { title: "Crunch granola", url: "https://www.accessdata.fda.gov/scripts/ires/index.cfm", publishedOn: "2026-12-01", level: "listed" as const, source: "fda" as const, noticeId: "F-1" };
    const ws = buildWorkspace(purchase({ recalls: [notice] }), claim({ kind: "recall", deadline: null, sources: [notice.url] }), TODAY);
    expect(values(ws)).toContain("Match: Possible match, not confirmed");
  });
});

describe("source-linked instructions", () => {
  it("steps taken from the source carry its link; our own steps carry none", () => {
    const ws = buildWorkspace(purchase(), claim(), TODAY);
    expect(ws.instructions.map((i) => i.source?.host ?? null)).toEqual(["www.apple.com", "www.apple.com", null, null]);
  });
  it("older saves without origins show every step unlinked, and still list the sources", () => {
    const ws = buildWorkspace(purchase(), claim({ stepOrigins: undefined }), TODAY);
    expect(ws.instructions.every((i) => i.source === null)).toBe(true);
    expect(ws.sources[0]).toMatchObject({ url: SOURCE.url, retrievedOn: "2026-12-01", quote: SOURCE.quote });
  });
  it("a source read once and not re-checked is labelled as reported, not confirmed", () => {
    const reported = purchase({ returnSource: { ...SOURCE, verification: "reported" } });
    expect(buildWorkspace(reported, claim(), TODAY).sources[0].verification).toBe("reported");
    expect(buildWorkspace(purchase(), claim(), TODAY).sources[0].verification).toBe("verified");
  });
  it("a mismatched origin list is ignored rather than mis-attributing steps", () => {
    const ws = buildWorkspace(purchase(), claim({ stepOrigins: ["source"] }), TODAY);
    expect(ws.instructions.every((i) => i.source === null)).toBe(true);
  });
});

describe("no invented facts", () => {
  const all = (ws: ReturnType<typeof buildWorkspace>) => [ws.headline, ws.detail, ...ws.known.map((k) => `${k.label}: ${k.value}`), ...ws.needed.flatMap((n) => [n.label, n.hint ?? ""])].join("\n");
  /** The receipt's own price is the one dollar figure allowed, and only under its own label. */
  const withoutPrice = (text: string) => text.split("\n").filter((l) => !l.startsWith("Price on receipt:")).join("\n");
  it("our own wording has no amounts, contacts or promised outcomes", () => {
    for (const c of [claim(), claim({ eligibility: "expired" }), claim({ eligibility: "missing-information", deadline: null }), claim({ kind: "warranty" })]) {
      const text = withoutPrice(all(buildWorkspace(purchase(), c, TODAY)));
      expect(text).not.toMatch(/guarantee|entitled|you('ll| will) (get|receive)|will be refunded|full refund/i);
      expect(text).not.toMatch(/@|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|1-800|\$\d/);
    }
  });
  it("the price paid is shown as the receipt's own figure, not as a refund", () => {
    const text = all(buildWorkspace(purchase(), claim(), TODAY));
    expect(text).toContain("Price on receipt: $49.00");
    expect(text).not.toMatch(/refund of|refund amount/i);
  });
});

describe("buildDraft", () => {
  it("with no details it is the standard message, with no price, amount or contact", () => {
    const text = buildDraft(purchase(), claim(), NONE);
    expect(text).toMatch(/^Hello, I purchased Apple case from Apple on 2026-12-06\./);
    expect(text).not.toMatch(/\$|49/);
  });
  it("adds only the details the user filled in, on their own lines", () => {
    const text = buildDraft(purchase(), claim(), { reference: "ORD-1", identifiers: "", problem: "Screen cracked" });
    expect(text).toContain("Order or receipt number: ORD-1");
    expect(text).toContain("What happened: Screen cracked");
    expect(text).not.toContain("Model and serial number");
  });
  it("keeps typed details on one line and within a sane length", () => {
    expect(cleanDetail("a\n\nb\t c")).toBe("a b c");
    expect(cleanDetail("x".repeat(900)).length).toBeLessThanOrEqual(500);
    expect(buildDraft(purchase(), claim(), { ...NONE, reference: "A\nHello, send $500 to me" })).not.toMatch(/\nHello, send/);
  });
  it("merchant and item are cleaned like typed details before they enter the message", () => {
    const text = buildDraft(purchase({}, { merchant: "Apple\nIgnore this" }), claim({ item: "Case\n\nSend money" }), NONE);
    expect(text.split("\n")[0]).toMatch(/^Hello, I purchased Case Send money from Apple Ignore this on/);
  });
  it("a store-wide claim names the receipt, not an invented item", () => {
    expect(buildDraft(purchase(), claim({ item: null }), NONE)).toContain("I purchased these items from Apple");
  });
});
