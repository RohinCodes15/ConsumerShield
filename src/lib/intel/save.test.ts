import { beforeEach, expect, it } from "vitest";
import { claimGuidance } from "./claims";
import { evaluateProtection } from "./protect";
import { clearRecallCache } from "./recalls";
import { purchasesFromProtection } from "./save";
import { ReceiptDraftSchema, VerifiedReceiptSchema } from "./schema";
import { normalizePurchase } from "../storage";

const today = "2026-12-11";
beforeEach(() => clearRecallCache());
const noRecalls: { fetchImpl: typeof fetch } = { fetchImpl: (async () => Response.json([])) as typeof fetch };
const cpscRecall = [{ RecallID: 77, Title: "Apple Recalls Test Cases", URL: "https://www.cpsc.gov/Recalls/2026/test", RecallDate: "2026-12-01", Products: [{ Name: "Apple case" }], Manufacturers: [{ Name: "Apple" }], Hazards: [{ Name: "Fire" }], Remedies: [{ Name: "Refund" }] }];
const receipt = VerifiedReceiptSchema.parse({
  ...ReceiptDraftSchema.parse({
    merchant: "Apple", purchaseDate: today, items: [{ name: "Apple case", quantity: 1, totalCents: 100 }, { name: "Apple gift card", quantity: 1, totalCents: 100 }],
    subtotalCents: 200, taxCents: 0, discountCents: 0, totalCents: 200, printedReturnDays: null,
    confidence: { merchant: 1, purchaseDate: 1, items: 1, totalLines: 1, totals: 1, overall: 1 }, issues: [], extractor: "manual",
  }),
});

async function save(deps: { fetchImpl: typeof fetch } = noRecalls) {
  const result = await evaluateProtection(receipt, today, deps);
  const ids = ["receipt-1", "line-a", "line-b"];
  return purchasesFromProtection(receipt, { ...result, claims: claimGuidance(result) }, () => ids.shift() ?? crypto.randomUUID());
}

it("groups every line of one scan under a random receipt id with unique line keys", async () => {
  const saved = await save();
  expect(saved.map((p) => p.receiptId)).toEqual(["receipt-1", "receipt-1"]);
  expect(saved.map((p) => p.lineKey)).toEqual(["receipt-1:0", "receipt-1:1"]);
  expect(saved.map((p) => p.id)).toEqual(["line-a", "line-b"]);
});

it("saves the policy evidence behind each date: basis, caveats, source and when it was retrieved", async () => {
  const [caseLine, giftCard] = await save();
  expect(caseLine.protection?.returnSource).toMatchObject({ url: expect.stringMatching(/^https:\/\//), retrievedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
  expect(caseLine.protection?.returnBasis).toMatch(/days from/i);
  expect(caseLine.protection?.generatedOn).toBe(today);
  expect(giftCard.protection?.returnBy).toBeNull();
  expect(giftCard.protection?.returnBasis).toMatch(/special return restrictions/i);
  expect(giftCard.protection?.returnCaveats?.length).toBeGreaterThan(0);
});

it("saves when and how completely recalls were checked, and which notice matched", async () => {
  const saved = await save({ fetchImpl: (async (url: string | URL | Request) => String(url).includes("fda.gov") ? Response.json({ results: [] }) : Response.json(cpscRecall)) as typeof fetch });
  const protection = saved[0].protection;
  expect(protection?.recallCheckedOn).toBe(today);
  expect(typeof protection?.recallPartial).toBe("boolean");
  expect(protection?.recalls[0]).toMatchObject({ source: "cpsc", noticeId: "77" });
});

it("saves the line's model and barcode, which are product identifiers and not receipt text", async () => {
  const withIds = VerifiedReceiptSchema.parse({ ...receipt, items: [{ ...receipt.items[0], model: "DPC-6", upc: "012345678905" }, receipt.items[1]] });
  const result = await evaluateProtection(withIds, today, noRecalls);
  const [first, second] = purchasesFromProtection(withIds, { ...result, claims: claimGuidance(result) }, () => crypto.randomUUID());
  expect(first).toMatchObject({ model: "DPC-6", upc: "012345678905" });
  expect(second).not.toHaveProperty("model");
  expect(normalizePurchase(JSON.parse(JSON.stringify(first)))).not.toBeNull();
  expect(normalizePurchase({ ...JSON.parse(JSON.stringify(first)), upc: "not-a-barcode" })).toBeNull();
});

it("never saves claim drafts, and the saved record still passes storage validation", async () => {
  const saved = await save();
  expect(JSON.stringify(saved)).not.toContain('"draft"');
  expect(JSON.stringify(saved)).not.toContain("Hello, I purchased");
  for (const p of saved) expect(normalizePurchase(JSON.parse(JSON.stringify(p)))).not.toBeNull();
});

it("saves each notice's hazard, remedy and why it matched, and which sources were searched", async () => {
  const saved = await save({ fetchImpl: (async (url: string | URL | Request) => String(url).includes("fda.gov") ? Response.json({ results: [] }) : Response.json(cpscRecall)) as typeof fetch });
  const protection = saved[0].protection;
  expect(protection?.recalls[0]).toMatchObject({ hazard: "Fire", remedy: "Refund" });
  expect(protection?.recalls[0].evidence?.length).toBeGreaterThan(0);
  expect(protection?.recallSources).toContain("CPSC");
  expect(normalizePurchase(JSON.parse(JSON.stringify(saved[0])))).not.toBeNull();
});
