import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const V2 = "consumershield.purchases.v2";
const seedOne = (page: Page, over: Record<string, unknown> = {}) => page.addInitScript(([k, o]) => {
  const today = new Date(); const iso = (d: Date) => d.toISOString().slice(0, 10);
  const bought = new Date(today.getTime() - 5 * 864e5), until = new Date(today.getTime() + 9 * 864e5);
  localStorage.setItem(k as string, JSON.stringify({ version: 2, purchases: [{
    id: "s1", receiptId: "rcpt-1", lineKey: "rcpt-1:0", merchant: "Apple", item: "Apple USB-C case", price: 49, purchasedOn: iso(bought), returnDays: 14, warrantyMonths: 0, source: "receipt-scan",
    protection: { returnBy: iso(until), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok" }, ...(o as object),
  }] }));
}, [V2, over] as const);

test.describe("scan to dashboard handoff", () => {
  test("a just-saved receipt is announced, opened, and only announced once", async ({ page }) => {
    await seedOne(page);
    await page.goto("/app?saved=rcpt-1");
    await expect(page.getByRole("status").filter({ hasText: "Saved 1 item from Apple" })).toBeVisible();
    await expect(page.getByRole("list", { name: /Protection timeline/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("status").filter({ hasText: /^Saved / })).toHaveCount(0);
    expect(new URL(page.url()).search).toBe("");
  });

  test("an unknown saved id shows nothing and opens nothing", async ({ page }) => {
    await seedOne(page);
    await page.goto("/app?saved=<script>alert(1)</script>");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /^Saved / })).toHaveCount(0);
    await expect(page.getByRole("list", { name: /Protection timeline/ })).toHaveCount(0);
  });

  test("the demo notice appears only while starter rows are on the dashboard", async ({ page }) => {
    await seedOne(page);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Starter purchases and notices are made up/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset demo" })).toHaveCount(0);
  });
});

test.describe("dashboard shell", () => {
  test("scanning stays one click away and leads back to the scanner", async ({ page }) => {
    await seedOne(page);
    await page.goto("/app");
    await page.getByRole("main").getByRole("link", { name: "Scan a receipt" }).first().click();
    await expect(page).toHaveURL(/\/#scan$/);
    await expect(page.locator("#scan")).toBeVisible();
  });

  test("before storage is read, the server HTML holds a busy placeholder, not bare text", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/app");
    await expect(page.getByRole("status", { name: "Loading your purchases" })).toHaveAttribute("aria-busy", "true");
    await ctx.close();
  });

  test("every link has a real destination and every control has a name", async ({ page }) => {
    await seedOne(page);
    await page.goto("/app");
    await page.locator("details summary").first().click();
    const bad = await page.evaluate(() => [
      ...[...document.querySelectorAll("main a")].filter((a) => { const h = a.getAttribute("href"); return !h || h === "#"; }).map((a) => `link:${a.textContent}`),
      ...[...document.querySelectorAll("main button, main summary")].filter((b) => !(b.textContent ?? "").trim() && !b.getAttribute("aria-label")).map(() => "unnamed control"),
    ]);
    expect(bad).toEqual([]);
  });
});
