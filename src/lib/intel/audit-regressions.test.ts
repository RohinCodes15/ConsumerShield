import { afterEach, expect, it, vi } from "vitest";
import { validateUpload, MAX_PDF_BYTES } from "./upload";
import { evaluateReturn, evaluateWarranty } from "./policy";
import { rankMatches } from "./match";
import { clearRecallCache, lookupRecalls, mapFda, queriesFor } from "./recalls";
import { evaluateProtection } from "./protect";
import { claimGuidance } from "./claims";
import { purchasesFromProtection } from "./save";
import { ReceiptDraftSchema, VerifiedReceiptSchema } from "./schema";
import type { RecallNotice } from "./notice";

const today = "2026-12-11";
const notice: RecallNotice = { source: "cpsc", id: "test", title: "Acme Recalls Space Heaters", url: "https://www.cpsc.gov/Recalls", publishedOn: today, firms: ["Acme"], productNames: ["Acme space heater"], text: "Model AX-2050", upcs: [], codeInfo: null, hazard: null, remedy: null };
afterEach(() => clearRecallCache());

it.each(["Apple Store Store 123", "Apple Market", "Green Apple", "Apple Store Outlet", "Pineapple", "Apple Authorized Reseller"])("does not assign Apple returns to %s", (merchant) => {
  expect(evaluateReturn({ merchant, purchaseDate: today, itemNames: ["case"], printedReturnDays: null }, today).status).toBe("unknown");
});
it.each(["Apple", "Apple Store", "APPLE STORE #123"])("recognizes controlled store alias %s", (merchant) => {
  expect(evaluateReturn({ merchant, purchaseDate: today, itemNames: ["case"], printedReturnDays: null }, today).status).toBe("estimated");
});
it.each(["Nintendo Switch cases", "Keurig brewer cartridge", "iRobot vacuum charger", "Ethernet switch", "Nintendo Switch case", "Nintendo game", "Nintendo Switch controller", "Nintendo Switch screen protector", "Keurig coffee pods", "iRobot Roomba replacement filter", "Instant Pot sealing ring", "Nintendo", "Keurig"])("does not assign an appliance or console warranty to %s", (itemName) => {
  expect(evaluateWarranty({ itemName, purchaseDate: today }, today)).toMatchObject({ status: "unknown", endsOn: null });
});
it.each(["Nintendo Switch console", "Keurig coffee brewer", "iRobot robot vacuum", "Roomba vacuum", "Instant Pot pressure cooker"])("keeps in-scope estimates for %s", (itemName) => {
  expect(evaluateWarranty({ itemName, purchaseDate: today }, today)).toMatchObject({ status: "estimated", endsOn: "2027-12-11" });
});
it("exclusion words must describe the same item, and exact tokens", () => {
  const base = { merchant: "Apple", purchaseDate: today, printedReturnDays: null };
  expect(evaluateReturn({ ...base, itemNames: ["gift wrapping", "card reader"] }, today).status).toBe("estimated");
  expect(evaluateReturn({ ...base, itemNames: ["software"] }, today)).toMatchObject({ status: "unknown", deadline: null });
});
it("keeps item return restrictions through claim generation and saved purchases", async () => {
  const receipt = VerifiedReceiptSchema.parse({ ...ReceiptDraftSchema.parse({ merchant: "Apple", purchaseDate: today, items: [{ name: "Apple case", quantity: 1, totalCents: 100 }, { name: "Apple gift card", quantity: 1, totalCents: 100 }], subtotalCents: 200, taxCents: 0, discountCents: 0, totalCents: 200, printedReturnDays: null, confidence: { merchant: 1, purchaseDate: 1, items: 1, totals: 1, overall: 1 }, issues: [], extractor: "manual" }) });
  const result = await evaluateProtection(receipt, today, { fetchImpl: vi.fn(async () => Response.json([])) });
  expect(result.returns.status).toBe("unknown");
  expect(result.items[0].returns?.deadline).toBe("2027-01-08");
  expect(result.items[1].returns?.deadline).toBeNull();
  const claims = claimGuidance(result);
  expect(claims.find(c => c.kind === "return" && c.item === "Apple gift card")).toMatchObject({ eligibility: "missing-information", deadline: null });
  const saved = purchasesFromProtection(receipt, { ...result, claims }, () => crypto.randomUUID());
  expect(saved[0].protection?.returnBy).toBe("2027-01-08");
  expect(saved[1].protection?.returnBy).toBeNull();
  expect(saved[1].protection?.claims?.some(c => c.item === "Apple case")).toBe(false);
});
it("matches complete barcode tokens but never substrings or alphanumeric codes", () => {
  const item = { name: "Unrelated", upc: "123456789012" };
  for (const codeInfo of ["01234567890123", "A123456789012B", "123456789012999"]) {
    expect(rankMatches(item, [{ ...notice, codeInfo }])).toEqual([]);
  }
  expect(rankMatches(item, [{ ...notice, codeInfo: "UPC: 123456789012, lot 12" }])[0]?.level).toBe("listed");
});
it("exact model matches list; OCR substitutions remain possible; conflicting models reject", () => {
  expect(rankMatches({ name: "Acme space heater", model: "AX2050" }, [notice])[0]?.level).toBe("listed");
  expect(rankMatches({ name: "Acme space heater", model: "AX-2O5O" }, [notice])[0]?.level).toBe("possible");
  expect(rankMatches({ name: "Acme space heater", model: "AX-9999" }, [notice])).toEqual([]);
});
it("FDA barcode matches never confirm an affected lot", () => {
  const result = rankMatches({ name: "Acme food", upc: "123456789012" }, [{ ...notice, source: "fda", codeInfo: "UPC 123456789012; lot A" }]);
  expect(result[0]?.level).toBe("possible");
});
it("prioritizes explicit identifiers without increasing the CPSC request budget", () => {
  expect(queriesFor({ name: "A", model: "AX-2050" })[0]).toEqual({ param: "ProductModel", value: "ax-2050" });
  expect(queriesFor({ name: "A", upc: "123456789012" })[0]).toEqual({ param: "UPC", value: "123456789012" });
  expect(queriesFor({ name: "Acme space heater", model: "AX-2050", upc: "123456789012" }).map(q => q.param))
    .toEqual(["ProductModel", "UPC", "RecallTitle"]);
  expect(queriesFor({ name: "Acme space heater", model: "AX-2050" }).length).toBeLessThanOrEqual(3);
});
it("retrieves barcode candidates from FDA even when the receipt name has no food word", async () => {
  const fetchImpl = vi.fn(async (url: string | URL | Request) => String(url).includes("api.fda.gov") ? Response.json({ results: [{ recall_number: "test", product_description: "Example", report_date: "20261211", code_info: "123456789012" }] }) : Response.json([]));
  const result = await lookupRecalls({ name: "A", upc: "123456789012", quantity: 1, totalCents: 100 }, { fetchImpl });
  expect(fetchImpl.mock.calls.some(([url]) => new URL(String(url)).searchParams.get("search") === 'code_info:"123456789012"')).toBe(true);
  expect(result.status === "ok" && result.matches[0]?.level).toBe("possible");
});

it("rejects PDFs above their smaller resource budget before starting a parser", () => {
  const bytes = new Uint8Array(MAX_PDF_BYTES + 1);
  bytes.set(new TextEncoder().encode("%PDF-1.7"));
  expect(validateUpload(bytes)).toMatchObject({ ok: false, code: "too-large" });
});

it.each(["Giftcard", "Apple gift cards", "GIFTCARDS"])("withholds a return deadline for %s", name => {
  expect(evaluateReturn({ merchant: "Apple", purchaseDate: today, itemNames: [name], printedReturnDays: 30 }, today))
    .toMatchObject({ status: "unknown", deadline: null });
});

it("never creates a barcode from the truncated prefix of a longer FDA code", () => {
  const notices = mapFda({ results: [{ recall_number: "test", report_date: "20261211",
    product_description: "Example", code_info: " ".repeat(988) + "123456789012345" }] });
  expect(notices).toHaveLength(1);
  expect(rankMatches({ name: "Unrelated", upc: "123456789012" }, notices)).toEqual([]);
});

it("does not list a shared model across brands or treat wattage as a model", () => {
  expect(rankMatches({ name: "Other space heater", model: "AX2050" }, [notice])[0]?.level).toBe("possible");
  expect(rankMatches({ name: "Acme space heater", model: "1500W" }, [{ ...notice, text: "1500W heater" }])[0]?.level).toBe("possible");
});

it("extracts local pixels with no key and no application fetch", async () => {
  const { readFileSync } = await import("node:fs");
  const { extractReceipt } = await import("./extract");
  const network = vi.fn(() => { throw new Error("Network disabled"); });
  vi.stubEnv("ANTHROPIC_API_KEY", undefined);
  vi.stubGlobal("fetch", network);
  try {
    const result = await extractReceipt(readFileSync("bench/receipts/r02-clean.png"), { today });
    expect(result.ok && result.data.draft).toMatchObject({ extractor: "local-ocr", purchaseDate: "2026-10-03" });
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
