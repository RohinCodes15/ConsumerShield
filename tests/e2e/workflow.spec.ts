import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

interface Label { id: string; merchant: string; items: { name: string }[] }
const LABELS: Label[] = JSON.parse(readFileSync("bench/receipts/labels.json", "utf8"));
const label = (id: string) => LABELS.find((l) => l.id === id) as Label;

// Clean receipts the other specs never upload. Each has a different store and basket.
const UNSEEN = ["r07-clean-hd", "r13-clean-hd", "r20-clean"];
const ALERT_BUTTON = /Start a return|Ask about coverage|See what to ask for|Ask for an adjustment/;

const trackConsole = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

// Start with an empty dashboard so the only alerts are the ones the uploaded receipt produced.
const emptyDashboard = (page: Page) => page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));

const uploadAndVerify = async (page: Page, id: string) => {
  await emptyDashboard(page);
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles(`bench/receipts/${id}.png`);
  await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 40_000 });
};

test.describe("receipt to claim, unseen receipts", () => {
  test.describe.configure({ mode: "serial" });
  const seen = new Map<string, string>();

  for (const id of UNSEEN) {
    test(`${id}: upload, review, protect, save, claim`, async ({ page }) => {
      const errors = trackConsole(page);
      const truth = label(id);
      await uploadAndVerify(page, id);

      // Extraction follows the uploaded pixels, not a canned answer.
      const store = (await page.getByLabel("Store").inputValue()).toLowerCase();
      expect(store.replace(/[^a-z]/g, "")).toContain(truth.merchant.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5));
      await expect(page.getByLabel("Item name").first()).not.toHaveValue("");
      const itemsRead = await page.getByLabel("Item name").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value).join("|"));

      await page.getByLabel(/I checked the merchant/).check();
      await page.getByRole("button", { name: "Check protection" }).click();
      await expect(page.getByRole("region", { name: "Return window", exact: true })).toBeVisible({ timeout: 40_000 });
      const resultText = await page.locator("[aria-live=polite]").first().innerText();
      expect(resultText).not.toMatch(/guaranteed refund|you will (get|receive)|is covered/i);
      seen.set(id, `${store}::${itemsRead}`);

      await page.getByRole("button", { name: "Save to my dashboard" }).click();
      await expect(page).toHaveURL(/\/app/);
      await page.getByRole("button", { name: ALERT_BUTTON }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText(/estimate|Not enough verified information|appears to have passed/i).first()).toBeVisible();
      await expect(dialog.getByText(/Next steps/)).toBeVisible();
      await dialog.getByRole("navigation", { name: "Claim steps" }).getByRole("button", { name: "Message", exact: true }).click();
      await expect(dialog.getByLabel(/Your message/)).not.toHaveValue("");
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }

  test("different receipts give different results", () => {
    expect(seen.size).toBe(UNSEEN.length);
    expect(new Set(seen.values()).size).toBe(UNSEEN.length);
  });
});

test.describe("failures never fall back to made-up results", () => {
  test("protection outage keeps the corrections and shows no results", async ({ page }) => {
    await page.route("**/api/protect", (route) => route.abort("failed"));
    await uploadAndVerify(page, "r14-clean");
    const merchant = "Edited store";
    await page.getByLabel("Store").fill(merchant);
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "We could not reach the server" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Return window", exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Store")).toHaveValue(merchant);
    await expect(page.getByRole("button", { name: "Save to my dashboard" })).toHaveCount(0);
  });

  // Regression: an empty HTTP 500 (stale build, crashed route) used to read as "We could not reach the server".
  test("an empty server error names the server problem, not the connection", async ({ page }) => {
    await page.route("**/api/extract", (route) => route.fulfill({ status: 500, body: "" }));
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r14-clean.png");
    const alert = page.getByRole("alert").filter({ hasText: /HTTP 500/ });
    await expect(alert).toBeVisible({ timeout: 15_000 });
    await expect(alert).not.toContainText(/could not reach/i);
    await expect(page.getByLabel("Store")).toHaveCount(0);
  });

  test("a dropped connection still says the server could not be reached", async ({ page }) => {
    await page.route("**/api/extract", (route) => route.abort("connectionreset"));
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r14-clean.png");
    await expect(page.getByRole("alert").filter({ hasText: /could not reach the server/i })).toBeVisible({ timeout: 15_000 });
  });

  test("extraction outage shows an error and no sample data", async ({ page }) => {
    await page.route("**/api/extract", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, code: "internal", message: "Something went wrong reading that file." }) }));
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r14-clean.png");
    await expect(page.getByRole("alert").filter({ hasText: /went wrong|couldn't/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel("Store")).toHaveCount(0);
  });
});

test.describe("sample demo works on its own", () => {
  test("sample scan runs with the extraction API down", async ({ page }) => {
    await page.route("**/api/**", (route) => route.abort("failed"));
    await page.goto("/");
    await page.getByRole("button", { name: "Scan a sample receipt" }).click();
    await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 6000 });
    await expect(page.getByText(/Sample receipt, made up for this demo/)).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("a real receipt works end to end at 390px without overflow", async ({ page }) => {
    await uploadAndVerify(page, "r07-clean-hd");
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("region", { name: "Return window", exact: true })).toBeVisible({ timeout: 40_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
