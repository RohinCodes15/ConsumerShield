import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function scanSample(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Scan a sample receipt" }).click();
  await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 6000 });
}

test.describe("home page", () => {
  test("scans a sample receipt and shows its dates", async ({ page }) => {
    await scanSample(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("return, warranty or refund");
    await expect(page.getByText("Return by")).toBeVisible();
    await expect(page.getByText(/You have 30 days to return it/)).toBeVisible();
  });

  test("saving a scan adds it to the dashboard", async ({ page }) => {
    await scanSample(page);
    await page.getByRole("button", { name: "Save to my dashboard" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText("Warmly Space Heater").first()).toBeVisible();
  });

  test("scan another cycles to a different sample", async ({ page }) => {
    await scanSample(page);
    await page.getByRole("button", { name: "Scan another" }).click();
    await expect(page.getByText("Hearth & Co.").first()).toBeVisible();
  });

  test("rejects an unsupported file type", async ({ page }) => {
    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await expect(page.getByRole("alert").filter({ hasText: "isn't supported" })).toBeVisible();
  });

  test("an image upload runs the demo and says it was not read", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/your file is not read or uploaded/i)).toBeVisible();
    await page.locator("input[type=file]").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("x") });
    await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 6000 });
  });
});

test.describe("dashboard", () => {
  test("shows demo data and the most urgent alert first", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Demo data.", { exact: true })).toBeVisible();
    const cards = page.locator("section[aria-labelledby=attention-title] li");
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText("Return window closes in 6 days");
    await page.getByRole("button", { name: /Show \d+ more/ }).click();
    await expect(page.getByText(/This is a made-up notice, not a real recall/).first()).toBeVisible();
  });

  test("claim: edit, copy, mark sent, close", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/never guaranteed/)).toBeVisible();
    await dialog.getByLabel(/Your message/).fill("My own words");
    await dialog.getByRole("button", { name: "Copy message" }).click();
    await expect(dialog.getByText(/^Copied\./)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("My own words");
    await dialog.getByRole("button", { name: "Mark as sent" }).click();
    await expect(dialog.getByText("Marked as sent")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Claim sent").first()).toBeVisible();
  });

  test("can change the request type", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).first().click();
    await page.getByRole("button", { name: "Change request" }).click();
    await page.getByLabel("Use the warranty").click();
    await expect(page.getByRole("heading", { name: "Use the warranty" })).toBeVisible();
  });

  test("remove a purchase, survive reload, reset", async ({ page }) => {
    await page.goto("/app");
    await page.getByText("Linen Throw Blanket").click();
    await page.getByRole("button", { name: "Remove this purchase" }).click();
    await expect(page.getByText("Linen Throw Blanket")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Linen Throw Blanket")).toHaveCount(0);
    await page.getByRole("button", { name: "Reset demo" }).click();
    await expect(page.getByText("Linen Throw Blanket")).toBeVisible();
  });

  test("corrupt storage falls back to demo data", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("consumershield:purchases:v1", "{broken"));
    await page.goto("/app");
    await expect(page.getByText("Northline Wireless Headphones").first()).toBeVisible();
  });
});

test.describe("quality", () => {
  test("no sideways scroll at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/", "/app"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, path).toBe(false);
    }
  });

  test("reduced motion makes the scan near-instant", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Scan a sample receipt" }).click();
    await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 1500 });
  });

  for (const path of ["/", "/app"]) {
    test(`${path} has no serious accessibility issues`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(800);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }
});
