import { expect, it } from "vitest";
import { claimDraft, claimGuidance } from "./claims";
import { ReceiptDraftSchema } from "./schema";
import { mapCpsc } from "./recalls";
import { evaluateReturn } from "./policy";
it("rejects impossible calendar dates", () => {
  expect(ReceiptDraftSchema.shape.purchaseDate.safeParse("2026-02-30").success).toBe(false);
});
it("rejects javascript official-host links", () => {
  expect(mapCpsc([{ Title: "Recall", RecallID: 1, URL: "javascript://cpsc.gov/alert" }])).toEqual([]);
});
it("does not match a merchant containing apple inside another name", () => {
  expect(evaluateReturn({merchant:"pineapple",purchaseDate:"2026-12-01",itemNames:[],printedReturnDays:null},"2026-12-11").status).toBe("unknown");
});
it("requests evidence rather than promising a remedy when policy is absent", () => {
  const claims=claimGuidance({merchant:"Synthetic Store",purchaseDate:"2026-12-01",generatedOn:"2026-12-11",notChecked:0,items:[],returns:{status:"unknown",deadline:null,daysLeft:null,basis:"No policy",source:null,caveats:[]}});
  expect(claims[0].eligibility).toBe("missing-information");
  expect(claims[0].sources).toEqual([]);
  expect(claims[0].draft).toContain("Please confirm eligibility");
});

it("validates the complete API claim contract and HTTPS sources", async () => {
  const { ClaimGuidanceSchema } = await import("./claims");
  const claim = {kind:"recall",item:"Test",eligibility:"possible",deadline:null,sources:["https://www.cpsc.gov/Recalls"],documents:[],steps:[],draft:"Please confirm eligibility."};
  expect(ClaimGuidanceSchema.safeParse(claim).success).toBe(true);
  expect(ClaimGuidanceSchema.safeParse({...claim,sources:["javascript:alert(1)"]}).success).toBe(false);
  expect(ClaimGuidanceSchema.safeParse({...claim,eligibility:"guaranteed"}).success).toBe(false);
});

it("builds the claim message from saved facts alone, so it never has to be stored", () => {
  const text = claimDraft({ kind: "warranty", item: "Desk Lamp", merchant: "Acme", purchaseDate: "2026-12-01" });
  expect(text).toContain("Desk Lamp");
  expect(text).toContain("Acme");
  expect(text).toContain("2026-12-01");
  expect(claimDraft({ kind: "return", item: null, merchant: "Acme", purchaseDate: "2026-12-01" })).toContain("these items");
});
