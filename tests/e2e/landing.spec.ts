import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const journey = (page: Page) => page.getByRole("region", { name: "From a receipt to what you can do about it" });
const PANELS = ["Return window", "Warranty", "Recall check"] as const;

const scrollThrough = async (page: Page) => {
  const box = await journey(page).evaluate((el) => ({ top: el.getBoundingClientRect().top + window.scrollY, height: el.getBoundingClientRect().height }));
  await page.evaluate(([top, height]) => window.scrollTo(0, top + height - window.innerHeight), [box.top, box.height]);
  await page.waitForTimeout(700);
};

test.describe("landing page", () => {
  test("one dominant call to action opens the scanner, and the headline says what the product does", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("#hero");
    await expect(hero.getByRole("heading", { level: 1 })).toContainText(/receipt/i);
    const cta = hero.getByRole("link", { name: "Scan a receipt", exact: true });
    await expect(cta).toHaveCount(1);
    await expect(cta).toHaveAttribute("href", "#scan");
    await expect(page.locator("#scan")).toBeVisible();
  });

  test("it shows no usage counters, testimonials or savings figures", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Example numbers, not real usage")).toHaveCount(0);
    await expect(page.getByText(/Receipts read:|Return windows watched:|Price drops spotted:/)).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/\$\d[\d,]*\s*(saved|back)|\d+%\s*(of users|faster)|trusted by/i);
  });

  test("the receipt-to-protection story is labelled illustrative and resolves into three evidence panels", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await journey(page).scrollIntoViewIfNeeded();
    await expect(journey(page).getByText("Illustrative example. The receipt and every result here are made up.")).toBeVisible();
    await scrollThrough(page);
    for (const name of PANELS) await expect(journey(page).getByRole("article", { name })).toBeVisible();
    for (const name of PANELS) await expect(journey(page).getByRole("article", { name })).toHaveCSS("opacity", "1");
  });

  test("the possible recall match is never presented as confirmed or safe", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await scrollThrough(page).catch(() => undefined);
    await journey(page).scrollIntoViewIfNeeded();
    const text = await journey(page).innerText();
    expect(text).toMatch(/possible match/i);
    expect(text).toMatch(/not confirmed/i);
    expect(text).not.toMatch(/\bsafe\b(?! or covered)|\bconfirmed recall\b|guaranteed/i);
  });

  test("on a phone it is a plain stack with every panel readable and no sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await journey(page).scrollIntoViewIfNeeded();
    for (const name of PANELS) { const p = journey(page).getByRole("article", { name }); await p.scrollIntoViewIfNeeded(); await expect(p).toBeVisible(); await expect(p).toHaveCSS("opacity", "1"); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });

  test("with reduced motion the panels are simply there", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await journey(page).scrollIntoViewIfNeeded();
    for (const name of PANELS) await expect(journey(page).getByRole("article", { name })).toHaveCSS("opacity", "1");
  });

  test("an evidence and limits section names the sources and what the product cannot tell you", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Where this comes from, and what it cannot tell you" });
    await section.scrollIntoViewIfNeeded();
    await expect(section).toContainText("Consumer Product Safety Commission");
    await expect(section).toContainText("openFDA");
    await expect(section).toContainText(/not proof/i);
    await expect(section).toContainText(/never sent to stores/i);
  });

  for (const [name, size] of [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]] as const) {
    test(`new landing sections have no serious axe violations (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      await journey(page).scrollIntoViewIfNeeded();
      if (name === "desktop") await scrollThrough(page);
      await page.getByRole("region", { name: "Where this comes from, and what it cannot tell you" }).scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }
});
