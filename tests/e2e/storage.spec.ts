import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const V1 = "consumershield.demo.v1";
const V2 = "consumershield.purchases.v2";
const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const receiptRow = (id: string, item: string) => ({
  id, merchant: "Apple", item, price: 20, purchasedOn: isoIn(-9), returnDays: 14, warrantyMonths: 0, source: "receipt-scan",
  protection: { returnBy: isoIn(5), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok" },
});
const seedOnce = (page: Page, key: string, value: string) =>
  page.addInitScript(([k, v]) => { if (!localStorage.getItem("consumershield.purchases.v2") && !localStorage.getItem("seeded")) { localStorage.setItem(k, v); localStorage.setItem("seeded", "1"); } }, [key, value]);
const dump = (page: Page) => page.evaluate(() => Object.entries(localStorage).map(([k, v]) => `${k}=${v}`).join("\n"));

test.describe("saved purchases survive bad data", () => {
  test("one unreadable row no longer wipes the valid purchases", async ({ page }) => {
    await seedOnce(page, V1, JSON.stringify([receiptRow("a", "Keeper One"), { id: "broken", merchant: 7 }, receiptRow("b", "Keeper Two")]));
    await page.goto("/app");
    await expect(page.getByRole("status").filter({ hasText: /set aside/ })).toBeVisible();
    await page.getByText("Keeper One").first().waitFor();
    await expect(page.getByText("Keeper Two").first()).toBeVisible();
    await expect(page.getByText("Northline Wireless Headphones")).toHaveCount(0);
    const stored = await dump(page);
    expect(stored).toContain("consumershield.quarantine.v1");
    expect(stored).toContain("broken");
    await page.reload();
    await expect(page.getByText("Keeper One").first()).toBeVisible();
  });

  test("old v1 data moves to v2 and the v1 copy is removed", async ({ page }) => {
    await seedOnce(page, V1, JSON.stringify([receiptRow("a", "Moved Item")]));
    await page.goto("/app");
    await expect(page.getByText("Moved Item").first()).toBeVisible();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys).toContain(V2);
    expect(keys).not.toContain(V1);
  });

  test("Reset demo restores the demo purchases and keeps every scanned one", async ({ page }) => {
    await seedOnce(page, V2, JSON.stringify({ version: 2, purchases: [receiptRow("real", "My Scanned Gadget")] }));
    await page.goto("/app");
    await expect(page.getByText("My Scanned Gadget").first()).toBeVisible();
    await page.getByRole("button", { name: "Reset demo" }).click();
    await expect(page.getByText("Northline Wireless Headphones").first()).toBeVisible();
    await expect(page.getByText("My Scanned Gadget").first()).toBeVisible();
    await page.reload();
    await expect(page.getByText("My Scanned Gadget").first()).toBeVisible();
  });

  test("a full browser store keeps what is saved and tells the user the change was not kept", async ({ page }) => {
    await seedOnce(page, V2, JSON.stringify({ version: 2, purchases: [receiptRow("real", "Already Saved")] }));
    await page.goto("/app");
    await expect(page.getByText("Already Saved").first()).toBeVisible();
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === "consumershield.purchases.v2") throw new DOMException("full", "QuotaExceededError");
        return original.call(this, key, value);
      };
    });
    await page.getByRole("button", { name: "Reset demo" }).click();
    await expect(page.getByRole("status").filter({ hasText: /couldn't save/ })).toBeVisible();
    const stored = JSON.parse(await page.evaluate((key) => localStorage.getItem(key) ?? "", V2));
    expect(stored.purchases.map((p: { id: string }) => p.id)).toEqual(["real"]);
  });
});

test("a real scan saves grouped evidence with no claim message or receipt text", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { if (!localStorage.getItem("seeded")) { localStorage.setItem("consumershield.demo.v1", "[]"); localStorage.setItem("seeded", "1"); } });
  await page.goto("/");
  await page.getByLabel("Receipt file").setInputFiles("bench/receipts/r20-clean.png");
  await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 60_000 });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Check protection" }).click();
  await expect(page.getByRole("region", { name: "Return window", exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Save to my dashboard" }).click();
  await page.waitForURL("**/app");
  const saved = JSON.parse(await page.evaluate((key) => localStorage.getItem(key) ?? "", V2)) as { version: number; purchases: Record<string, unknown>[] };
  expect(saved.version).toBe(2);
  expect(saved.purchases.length).toBeGreaterThan(0);
  const ids = new Set(saved.purchases.map((p) => p.receiptId));
  expect(ids.size).toBe(1);
  expect(new Set(saved.purchases.map((p) => p.lineKey)).size).toBe(saved.purchases.length);
  const text = JSON.stringify(saved);
  expect(text).not.toContain('"draft"');
  expect(text).not.toContain("I would like help checking whether");
  expect(text).not.toMatch(/"(ocr|rawText|text|image|dataUrl)"\s*:/i);
  const protection = saved.purchases[0].protection as Record<string, unknown>;
  expect(protection.generatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(protection.recallCheckedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
