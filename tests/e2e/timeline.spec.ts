import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const V2 = "consumershield.purchases.v2";
const isoIn = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const source = (over: object = {}) => ({ url: "https://www.apple.com/shop/help/returns_refund", verification: "verified", retrievedOn: isoIn(-10), effectiveOn: null, quote: null, ...over });
const base = { price: 20, returnDays: 0, warrantyMonths: 0, source: "receipt-scan" };
const prot = (over: object) => ({ returnBy: null, returnStatus: "unknown", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...over });

const PURCHASES = [
  { ...base, id: "a1", receiptId: "r1", lineKey: "r1:0", merchant: "Apple", item: "Apple case", purchasedOn: isoIn(-5),
    protection: prot({ returnBy: isoIn(9), returnStatus: "estimated", returnSource: source(), returnBasis: "14 days from purchase.", returnCaveats: ["Opened electronics can be refused."], generatedOn: isoIn(-5) }) },
  { ...base, id: "a2", receiptId: "r1", lineKey: "r1:1", merchant: "Apple", item: "Apple gift card", purchasedOn: isoIn(-5),
    protection: prot({ returnBasis: "This receipt includes items with special return restrictions.", returnCaveats: ["Gift cards are not returnable."] }) },
  { ...base, id: "n1", receiptId: "r2", lineKey: "r2:0", merchant: "GameStop", item: "Nintendo Switch console", purchasedOn: isoIn(-20),
    protection: prot({ warrantyEnds: isoIn(200), warrantyStatus: "estimated", warrantyBasis: "Nintendo lists 12 months.", warrantySource: source({ url: "https://www.nintendo.com/support/warranty", verification: "reported" }) }) },
  { ...base, id: "l1", receiptId: "r3", lineKey: "r3:0", merchant: "Instant Store", item: "Desk Lamp", purchasedOn: isoIn(-12),
    protection: prot({ returnBy: isoIn(2), returnStatus: "estimated", returnSource: source({ retrievedOn: isoIn(-200) }), returnBasis: "14 days from purchase." }) },
  { ...base, id: "old1", merchant: "Old Shop", item: "Old Kettle", purchasedOn: isoIn(-60),
    protection: prot({ returnBy: isoIn(-30), returnStatus: "estimated" }) },
];

const seed = (page: Page, purchases: unknown[]) =>
  page.addInitScript(([key, value]) => { if (!localStorage.getItem("seeded")) { localStorage.setItem(key, value); localStorage.setItem("seeded", "1"); } }, [V2, JSON.stringify({ version: 2, purchases })]);
const card = (page: Page, item: string) => page.locator("details", { hasText: item }).first();
const open = (page: Page, item: string) => page.locator("details", { hasText: item }).first().locator("summary").click();

test.describe("grouping and sorting", () => {
  test("lines of one scan share a receipt header, and groups run by soonest open deadline", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    const headers = page.getByRole("list", { name: "Purchases, soonest deadline first" }).getByRole("heading", { level: 3 });
    await expect(headers).toHaveText([/Instant Store/, /Apple/, /GameStop/]);
    await expect(headers.filter({ hasText: /Apple/ })).toContainText("2 items");
    const order = await page.locator("details summary").allInnerTexts();
    expect(order.findIndex((t) => t.includes("Desk Lamp"))).toBeLessThan(order.findIndex((t) => t.includes("Apple case")));
    expect(order.findIndex((t) => t.includes("Apple case"))).toBeLessThan(order.findIndex((t) => t.includes("Old Kettle")));
    expect(order.findIndex((t) => t.includes("Nintendo"))).toBeLessThan(order.findIndex((t) => t.includes("Old Kettle")));
  });

  test("a purchase with a closing deadline shows it without opening the card", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    await expect(page.locator("details", { hasText: "Desk Lamp" }).locator("summary")).toContainText(/2 days left/);
  });
});

test.describe("timeline milestones", () => {
  test("every status has its own word, and unknown protections show no date", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    await open(page, "Apple case");
    const apple = page.getByRole("list", { name: "Protection timeline for Apple case" });
    await expect(apple.getByRole("button", { name: /Return window[\s\S]*Estimated[\s\S]*9 days left/ })).toBeVisible();
    await expect(apple.getByRole("button", { name: /Warranty[\s\S]*Unknown[\s\S]*No verified warranty term/ })).toBeVisible();
    await open(page, "Nintendo Switch console");
    await expect(page.getByRole("list", { name: "Protection timeline for Nintendo Switch console" }).getByRole("button", { name: /Warranty[\s\S]*Reported, not confirmed/ })).toBeVisible();
    await open(page, "Old Kettle");
    await expect(page.getByRole("list", { name: "Protection timeline for Old Kettle" }).getByRole("button", { name: /Return window[\s\S]*Expired[\s\S]*closed/i })).toBeVisible();
  });

  test("a milestone opens its evidence by keyboard: basis, caveats, source and retrieval day", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    await open(page, "Apple case");
    const timeline = page.getByRole("list", { name: "Protection timeline for Apple case" });
    const warranty = timeline.getByRole("button", { name: /Warranty/ });
    await warranty.focus();
    await page.keyboard.press("Enter");
    await expect(warranty).toHaveAttribute("aria-expanded", "true");
    await expect(card(page, "Apple case").getByText(/no date is shown/i)).toBeVisible();
    const ret = timeline.getByRole("button", { name: /Return window/ });
    await ret.focus();
    await page.keyboard.press("Enter");
    await expect(ret).toHaveAttribute("aria-expanded", "true");
    await expect(warranty).toHaveAttribute("aria-expanded", "false");
    const evidence = card(page, "Apple case").getByRole("region", { name: /Evidence for Return window/ });
    await expect(evidence).toContainText("14 days from purchase.");
    await expect(evidence).toContainText("Opened electronics can be refused.");
    await expect(evidence).toContainText(/Retrieved/);
    await expect(evidence.getByRole("link", { name: /official source/i })).toHaveAttribute("href", /^https:\/\/www\.apple\.com/);
  });

  test("a policy read long ago is flagged, and an older save asks for a re-scan", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    await open(page, "Desk Lamp");
    await expect(card(page, "Desk Lamp").getByRole("region", { name: /Evidence for Return window/ })).toContainText(/more than 90 days ago/);
    await open(page, "Old Kettle");
    await page.getByRole("list", { name: "Protection timeline for Old Kettle" }).getByRole("button", { name: /Return window/ }).click();
    await expect(card(page, "Old Kettle").getByText(/Scan the receipt again/)).toBeVisible();
  });

  test("the page never calls anything safe or guaranteed, or promises money", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.goto("/app");
    for (const item of ["Apple case", "Nintendo Switch console", "Old Kettle"]) await open(page, item);
    // "not proof the product is safe" is the honest recall wording; every other use of the word is banned.
    const text = (await page.locator("main").innerText()).replace(/not proof the product is safe/gi, "");
    expect(text).not.toMatch(/\bsafe\b|guarantee|you('ll| will) (save|get)/i);
  });
});

test.describe("layout", () => {
  test("horizontal on desktop, vertical on mobile, and no overflow down to 320px", async ({ page }) => {
    await seed(page, PURCHASES);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/app");
    await open(page, "Apple case");
    const list = page.getByRole("list", { name: "Protection timeline for Apple case" });
    await expect(list).toHaveCSS("flex-direction", "row");
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      if (width <= 390) await expect(list).toHaveCSS("flex-direction", "column");
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    }
  });
});

test.describe("motion and accessibility", () => {
  test("reduced motion shows the same milestones and evidence", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", baseURL: "http://localhost:3100" });
    const page = await context.newPage();
    await seed(page, PURCHASES);
    await page.goto("/app");
    await open(page, "Apple case");
    const list = page.getByRole("list", { name: "Protection timeline for Apple case" });
    await expect(list.getByRole("button")).toHaveCount(3);
    // The soonest open deadline starts selected, so its evidence is already showing.
    await expect(card(page, "Apple case").getByRole("region", { name: /Evidence for Return window/ })).toContainText("14 days from purchase.");
    await context.close();
  });

  for (const [name, setup] of [
    ["with a card open and evidence showing", async (page: Page) => { await open(page, "Apple case"); await page.getByRole("list", { name: "Protection timeline for Apple case" }).getByRole("button", { name: /Return window/ }).click(); await page.waitForTimeout(600); }],
    ["with a reported warranty and an expired return open", async (page: Page) => { await open(page, "Nintendo Switch console"); await open(page, "Old Kettle"); }],
  ] as const) {
    test(`axe finds no serious problems ${name}`, async ({ page }) => {
      await seed(page, PURCHASES);
      await page.goto("/app");
      await setup(page);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }
});

test.describe("empty states", () => {
  test("no purchases invites a scan", async ({ page }) => {
    await seed(page, []);
    await page.goto("/app");
    await expect(page.getByText(/No purchases yet/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Scan a receipt" }).first()).toHaveAttribute("href", "/#scan");
  });

  test("only closed protections says so instead of looking empty", async ({ page }) => {
    await seed(page, PURCHASES.filter((p) => p.id === "old1"));
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/all caught up/i);
    await expect(page.getByText(/No open deadlines\. Every protection/)).toBeVisible();
  });
});
