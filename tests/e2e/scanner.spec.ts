import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

// Axe must measure the settled state. The page fades in and scroll-reveals sections for up to 0.7s, and a mid-fade
// element reads as near-transparent text. Looping scan animations never finish, so only finite ones are awaited.
const settled = (page: Page) => page.evaluate(async () => {
  for (let pass = 0; pass < 4; pass++) {
    // Scroll-linked animations only finish when the page is scrolled to their end, so only time-based ones are awaited.
    const finite = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity && !("source" in (a.timeline ?? {})));
    await Promise.allSettled(finite.map(a => a.finished));
    await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
  }
});

const image = readFileSync("bench/receipts/r02-clean.png").toString("base64");

for (const input of ["drop", "paste"] as const) {
  test(`${input} reads actual pixels and exposes accessible scan, review and claim states`, async ({ page }) => {
    test.setTimeout(90_000);
    if (input === "paste") {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    const axe = async () => {
      await settled(page);
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.filter(v => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    };
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/extract", async route => {
      const response = await route.fetch({ timeout: 60_000 });
      await gate;
      await route.fulfill({ response });
    });
    await page.goto("/");
    await page.getByLabel("Receipt file").evaluate((target, { image, input }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(image), c => c.charCodeAt(0))], "receipt.png", { type: "image/png" }));
      if (input === "drop") target.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }));
      else document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
    }, { image, input });
    try {
      const preview = page.getByRole("img", { name: "Preview of the receipt you uploaded" });
      await expect(preview).toBeVisible();
      await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(page.locator('[class*="animate-scan-loop"]')).toHaveCSS("animation-name", input === "paste" ? "none" : /scan/);
      await axe();
    } finally { release(); }

    await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 60_000 });
    await page.getByLabel("Store").fill("Apple Store");
    const check = page.getByRole("button", { name: "Check protection" });
    await check.click();
    await expect(page.getByText(/Confirm you checked the details/)).toBeVisible();
    await axe();
    await page.getByLabel(/I checked the merchant/).check();
    await check.click();
    // This test uses the live recall service. If it is down the screen must say so, so either honest title is correct.
    await expect(page.getByText(/^Analysis (complete|finished with gaps)$/)).toBeVisible({ timeout: 40_000 });
    await page.getByRole("button", { name: /Return window:.*Show claim guidance/ }).click();
    await expect(page.getByRole("button", { name: "Copy draft" }).first()).toBeVisible();
    await axe();
    if (input === "paste") expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
