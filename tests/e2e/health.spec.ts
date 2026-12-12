import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

// Console errors and warnings (hydration mismatches log as errors) and uncaught exceptions are failures.
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => problems.push(`exception: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/")) problems.push(`http ${r.status()}: ${r.url()}`); });
  return problems;
}

const overflows = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
const scrollThrough = async (page: Page) => {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 500) { await page.evaluate((top) => window.scrollTo(0, top), y); await page.waitForTimeout(60); }
  await page.evaluate(() => window.scrollTo(0, 0));
};

const profiles = [
  { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
  { name: "mobile", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { name: "reduced motion", use: { viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" as const } },
];

for (const profile of profiles) {
  test.describe(`${profile.name}: no console, hydration or network errors`, () => {
    test.use(profile.use);

    test("landing page, scanner idle, sample scan and dashboard", async ({ page }) => {
      const problems = watch(page);
      await page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await scrollThrough(page);
      await page.locator("#scan").scrollIntoViewIfNeeded();
      if (!profile.use.hasTouch) await page.locator("#scan").hover();
      await page.getByRole("button", { name: "Scan a sample receipt" }).click();
      await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 8_000 });
      await page.getByRole("button", { name: "Scan another" }).click();
      await expect(page.getByRole("button", { name: "Choose a receipt" })).toBeVisible();
      expect(await overflows(page)).toBe(false);
      await page.goto("/app");
      await page.waitForLoadState("networkidle");
      await scrollThrough(page);
      expect(await overflows(page)).toBe(false);
      expect(problems).toEqual([]);
    });

    test("real upload through review, protection, claim card and save", async ({ page }) => {
      test.setTimeout(120_000);
      const problems = watch(page);
      await page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));
      await page.goto("/");
      await page.getByLabel("Receipt file").setInputFiles("bench/receipts/r20-clean.png");
      await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 60_000 });
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "Check protection" }).click();
      await expect(page.getByRole("region", { name: "Return window", exact: true })).toBeVisible({ timeout: 60_000 });
      await page.getByRole("button", { name: /Show claim guidance/ }).first().click();
      await expect(page.getByRole("button", { name: "Copy draft" }).first()).toBeVisible();
      await page.getByRole("button", { name: "Back" }).click();
      expect(await overflows(page)).toBe(false);
      await page.getByRole("button", { name: "Save to my dashboard" }).click();
      await page.waitForURL("**/app");
      expect(problems.filter((p) => !/\/api\//.test(p))).toEqual([]);
    });
  });
}

test.describe("responsive layout", () => {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    test(`no horizontal overflow at ${width}px on both pages, with the scanner idle`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      expect(await overflows(page)).toBe(false);
      await page.goto("/app");
      await page.waitForLoadState("networkidle");
      expect(await overflows(page)).toBe(false);
    });
  }
});
