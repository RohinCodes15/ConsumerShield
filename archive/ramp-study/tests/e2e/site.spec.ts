import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("desktop navigation", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("hover opens a dropdown and moving away closes it", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Products" });
    await trigger.hover();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Products menu" })).toBeVisible();
    await page.mouse.move(700, 700);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("keyboard opens a dropdown and Escape closes it and restores focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Customers" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("hero email form validates input", async ({ page }) => {
    await page.goto("/");
    const form = page.locator("#hero form");
    await form.getByRole("button", { name: "Get started for free" }).click();
    await expect(form.locator("xpath=following-sibling::p")).toContainText("valid work email");
    await form.getByLabel("Work email").fill("ana@company.com");
    await form.getByRole("button", { name: "Get started for free" }).click();
    await expect(form.locator("xpath=following-sibling::p")).toContainText("design study");
  });

  test("recommendation picker requires a site and a topic, then returns matches", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Get my recommendations" }).click();
    await expect(page.locator("section[aria-labelledby=rec-heading] [role=alert]")).toContainText("company website");
    await page.getByLabel("Company website").fill("acme.com");
    await page.getByRole("button", { name: "Paying bills" }).click();
    await page.getByRole("button", { name: "Get my recommendations" }).click();
    await expect(page.getByRole("list", { name: "Your recommendations" })).toContainText("Bill pay");
  });

  test("approval threshold control changes the workflow outcome", async ({ page }) => {
    await page.goto("/");
    const input = page.getByLabel("Approval threshold in dollars");
    await expect(page.getByText("Route to the finance lead")).toBeVisible();
    await input.fill("9000");
    await expect(page.getByText("Approve automatically")).toBeVisible();
  });

  test("live ticker hides once the hero has scrolled away", async ({ page }) => {
    await page.goto("/");
    const ticker = page.getByRole("region", { name: "Live activity" });
    const top = async () => (await ticker.boundingBox())?.y ?? Infinity;
    await expect.poll(top).toBeLessThan(900);
    await page.evaluate(() => window.scrollTo(0, 3000));
    await expect.poll(top).toBeGreaterThanOrEqual(900);
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test("menu opens, expands a group and closes with Escape", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const dialog = page.getByRole("dialog", { name: "Site menu" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Products" }).click();
    await expect(dialog.getByRole("link", { name: /Company cards/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

  test("shows the final demo frame and a static ticker", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Auto-coding")).toBeVisible();
    const marquee = page.locator('[aria-label="Live activity"] .flex.w-max');
    await expect(marquee).not.toHaveClass(/animate-marquee/);
  });
});

test("home page has no serious or critical axe violations", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(1200);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});
