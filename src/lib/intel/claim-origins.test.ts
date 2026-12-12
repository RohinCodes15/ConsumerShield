import { beforeEach, describe, expect, it } from "vitest";
import { claimDraft, claimGuidance, SavedClaimSchema } from "./claims";
import { evaluateProtection } from "./protect";
import { clearRecallCache } from "./recalls";
import { ReceiptDraftSchema, VerifiedReceiptSchema } from "./schema";

const today = "2026-12-11";
beforeEach(() => clearRecallCache());
const receipt = (merchant: string, name: string) => VerifiedReceiptSchema.parse({
  ...ReceiptDraftSchema.parse({
    merchant, purchaseDate: today, items: [{ name, quantity: 1, totalCents: 1000 }], subtotalCents: 1000, taxCents: 0, discountCents: 0, totalCents: 1000, printedReturnDays: null,
    confidence: { merchant: 1, purchaseDate: 1, items: 1, totals: 1, overall: 1 }, issues: [], extractor: "manual",
  }),
});
const recallFetch = (async () => Response.json([{ RecallID: 5, Title: "Apple Recalls Test Cases", URL: "https://www.cpsc.gov/Recalls/2026/t", RecallDate: "2026-12-01", Products: [{ Name: "Apple case" }], Manufacturers: [{ Name: "Apple" }], Remedies: [{ Name: "Refund" }] }])) as typeof fetch;
const noRecall = (async () => Response.json([])) as typeof fetch;
const claims = async (merchant: string, name: string, fetchImpl = noRecall) => claimGuidance(await evaluateProtection(receipt(merchant, name), today, { fetchImpl }));

describe("step origins", () => {
  it("marks each step as taken from the official source or written by ConsumerShield, one per step", async () => {
    for (const c of await claims("Apple", "Apple case", recallFetch)) {
      expect(c.stepOrigins).toHaveLength(c.steps.length);
    }
  });

  it("policy basis and caveats come from the source; the closing checklist is ours", async () => {
    const ret = (await claims("Apple", "Apple case")).find((c) => c.kind === "return")!;
    expect(ret.sources.length).toBeGreaterThan(0);
    expect(ret.stepOrigins![0]).toBe("source");
    expect(ret.stepOrigins!.slice(-2)).toEqual(["ours", "ours"]);
  });

  it("nothing is attributed to a source when there is no source", async () => {
    const unknown = (await claims("Unlisted Shop", "Mystery thing")).find((c) => c.kind === "return")!;
    expect(unknown.sources).toEqual([]);
    expect(unknown.stepOrigins!.every((o) => o === "ours")).toBe(true);
  });

  it("a recall's remedy text comes from the notice, but our matching reasons never do", async () => {
    const recall = (await claims("Apple", "Apple case", recallFetch)).find((c) => c.kind === "recall")!;
    const remedyIndex = recall.steps.findIndex((s) => s === "Refund");
    expect(remedyIndex).toBeGreaterThan(-1);
    expect(recall.stepOrigins![remedyIndex]).toBe("source");
    expect(recall.stepOrigins![0]).toBe("ours");
    recall.steps.forEach((s, i) => { if (/match/i.test(s) && s !== "Refund") expect(recall.stepOrigins![i]).toBe("ours"); });
  });

  it("an older saved claim without origins still validates, and origins survive saving", async () => {
    const [first] = await claims("Apple", "Apple case");
    const { draft: _draft, ...legacy } = { ...first, stepOrigins: undefined };
    void _draft;
    expect(SavedClaimSchema.safeParse(legacy).success).toBe(true);
    expect(SavedClaimSchema.parse(first).stepOrigins).toEqual(first.stepOrigins);
  });
});

describe("claimDraft details", () => {
  const f = { kind: "warranty" as const, item: "Desk Lamp", merchant: "Instant Store", purchaseDate: "2026-11-29" };
  it("is unchanged when the user adds nothing", () => {
    expect(claimDraft(f)).toBe(claimDraft({ ...f, details: [] }));
    expect(claimDraft(f)).toMatch(/^Hello, I purchased Desk Lamp from Instant Store on 2026-11-29\./);
  });
  it("puts the user's own lines before the closing thanks", () => {
    const text = claimDraft({ ...f, details: ["Model and serial number: DL-9 / 123"] });
    expect(text).toMatch(/Model and serial number: DL-9 \/ 123\n\nThank you\.$/);
  });
});
