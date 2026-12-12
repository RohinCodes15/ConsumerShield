import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { evaluateProtection } from "@/lib/intel/protect";
import { claimGuidance } from "@/lib/intel/claims";
import { purchasesFromProtection } from "@/lib/intel/save";
import { buildDraft } from "@/lib/intel/validate";
import { parseReceiptText } from "@/lib/intel/parse";
import { VerifiedReceiptSchema } from "@/lib/intel/schema";
import { summarize } from "./outcomes";

it("separates repeated lines, mixed returns and incomplete searches through claim storage", async () => {
  const today = "2026-12-11";
  const parsed = parseReceiptText("Apple Store\n2026-12-01\nDREO HEATER 20.00\nDREO HEATER 20.00\nGift Card 10.00\nTOTAL 50.00");
  const draft = buildDraft({ parsed, extractor: "local-ocr", ocrConfidence: 90, today });
  expect(draft.issues.some(i => i.code === "review-required")).toBe(true);
  const receipt = VerifiedReceiptSchema.parse(draft);
  receipt.items[0].model = "DR-HSH015";
  receipt.items[1].model = "DR-HSH999";
  const fixture = JSON.parse(readFileSync("bench/fixtures/cpsc-dreo-2026-12-11.json", "utf8"));
  const result = await evaluateProtection(receipt, today, { fetchImpl: async () => Response.json(fixture) });
  const response = { ...result, claims: claimGuidance(result) };
  const saved = purchasesFromProtection(receipt, response, () => crypto.randomUUID());
  expect(saved[0].protection?.claims?.filter(c => c.kind === "recall")).toHaveLength(1);
  expect(saved[1].protection?.claims?.map(c => c.kind)).toEqual(["return", "warranty"]);
  expect(summarize(response)[0].headline).toBe("Check each item");
  const incomplete = summarize({ ...response, notChecked: 1, items: [
    { ...result.items[0], recall: { status: "skipped", reason: "Short name" } },
    { ...result.items[1], recall: { status: "ok", partial: true, checked: ["CPSC"], matches: [] } },
  ] });
  expect(incomplete[2].detail).toBe("3 items not fully checked");
});
