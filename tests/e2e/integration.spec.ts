import AxeBuilder from "@axe-core/playwright";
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
    await expect(page).toHaveURL(/\/app$/);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /^Saved / })).toHaveCount(0);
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
    await expect(page.getByText(/Everything here came from receipts you scanned/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Reset demo" })).toBeVisible();
  });
});

test.describe("accessibility of the new handoff states", () => {
  for (const [name, size] of [["desktop", { width: 1280, height: 900 }], ["mobile", { width: 390, height: 844 }]] as const) {
    test(`saved banner, open timeline and header have no serious axe violations (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedOne(page);
      await page.goto("/app?saved=rcpt-1");
      const banner = page.getByRole("status").filter({ hasText: /^Saved / });
      await expect(banner).toBeVisible();
      // Axe reads colors at one instant, so let the banner fade and the scroll to the receipt finish first.
      await expect(banner).toHaveCSS("opacity", "1");
      await page.waitForFunction(() => new Promise<boolean>((done) => { const y = window.scrollY; requestAnimationFrame(() => requestAnimationFrame(() => done(window.scrollY === y))); }));
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }

  test("reduced motion still shows the banner and the opened receipt", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seedOne(page);
    await page.goto("/app?saved=rcpt-1");
    await expect(page.getByRole("status").filter({ hasText: /^Saved / })).toBeVisible();
    await expect(page.getByRole("list", { name: /Protection timeline/ })).toBeVisible();
  });
});

test.describe("save and go straight to", () => {
  const claim = { kind: "return", eligibility: "possible", deadline: null, sources: [], steps: ["Check the store policy."], stepOrigins: ["ours"], documents: [], basis: "Estimate.", caveats: [], item: null };
  const seedWithClaim = (page: Page) => seedOne(page, { protection: { returnBy: new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", claims: [claim] } });

  test("next=claim opens that receipt's claim workspace", async ({ page }) => {
    await seedWithClaim(page);
    await page.goto("/app?saved=rcpt-1&next=claim");
    await expect(page.getByRole("dialog").getByRole("navigation", { name: "Claim steps" })).toBeVisible();
    await expect(page).toHaveURL(/\/app$/);
  });

  test("next=radar brings Recall Radar into view", async ({ page }) => {
    await seedWithClaim(page);
    await page.goto("/app?saved=rcpt-1&next=radar");
    await expect(page.locator("#radar")).toBeInViewport();
  });

  test("an unknown next value does nothing", async ({ page }) => {
    await seedWithClaim(page);
    await page.goto("/app?saved=rcpt-1&next=javascript:alert(1)");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the scanner offers the two shortcuts and an incomplete recall check never reads as complete", async ({ page }) => {
    await page.route("**/api/protect", async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      for (const item of body.data.items) item.recall = { status: "unavailable", reason: "The official recall services did not respond. Try again later. This is not a safety result." };
      await route.fulfill({ response: res, json: body });
    });
    await page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r07-clean-hd.png");
    await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 40_000 });
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByText("Analysis finished with gaps")).toBeVisible({ timeout: 40_000 });
    // Screen readers must hear the same thing: not "complete" when a check did not finish.
    await expect(page.getByRole("img", { name: /^Analysis finished with gaps/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /^Analysis complete/ })).toHaveCount(0);
    await expect(page.getByText("Analysis complete", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Save and see Recall Radar" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.locator("#radar")).toBeInViewport();
  });
});

test.describe("summary and filters", () => {
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const line = (id: string, item: string, returnBy: string, status: string) => ({ id, receiptId: `r-${id}`, lineKey: `r-${id}:0`, merchant: "Apple", item, price: 20, purchasedOn: day(-5), returnDays: 14, warrantyMonths: 0, source: "receipt-scan",
    protection: { returnBy, returnStatus: status, warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok" } });
  const seedMany = (page: Page) => page.addInitScript(([k, rows]) => localStorage.setItem(k as string, JSON.stringify({ version: 2, purchases: rows })),
    [V2, [line("a", "Open case", day(9), "estimated"), line("b", "Closed cable", day(-3), "expired")]] as const);

  test("the summary shows real counts and nothing else", async ({ page }) => {
    await seedMany(page);
    await page.goto("/app");
    const summary = page.getByRole("region", { name: "Summary" });
    await expect(summary.getByText("Purchases", { exact: true })).toBeVisible();
    await expect(summary.getByTestId("count-purchases")).toHaveText("2");
    await expect(summary.getByTestId("count-open")).toHaveText("1");
    await expect(summary.getByTestId("count-recall")).toHaveText("0");
    await expect(summary).not.toContainText(/score|saved \$|%/i);
  });

  test("a filter narrows the list, search narrows it further, and clearing restores it", async ({ page }) => {
    await seedMany(page);
    await page.goto("/app");
    const list = page.getByRole("list", { name: /Purchases, soonest deadline first/ });
    await expect(list.getByText("Open case")).toBeVisible();
    await expect(list.getByText("Closed cable")).toBeVisible();
    await page.getByRole("button", { name: /^Expired/ }).click();
    await expect(page.getByRole("button", { name: /^Expired/ })).toHaveAttribute("aria-pressed", "true");
    await expect(list.getByText("Closed cable")).toBeVisible();
    await expect(list.getByText("Open case")).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Search purchases" }).fill("zzz-nothing");
    await expect(page.getByText("No purchases match")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(list.getByText("Open case")).toBeVisible();
    await expect(list.getByText("Closed cable")).toBeVisible();
  });

  test("filters work from the keyboard", async ({ page }) => {
    await seedMany(page);
    await page.goto("/app");
    await page.getByRole("button", { name: /^Open deadlines/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /^Open deadlines/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("list", { name: /Purchases, soonest/ }).getByText("Closed cable")).toHaveCount(0);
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

  test("the header marks the dashboard as the current page and drops its own redundant shortcut", async ({ page }) => {
    await seedOne(page);
    const header = page.getByRole("banner");
    await page.goto("/");
    await expect(header.getByRole("link", { name: "Open dashboard" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).not.toHaveAttribute("aria-current", "page");
    await page.goto("/app");
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(header.getByRole("link", { name: "Open dashboard" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Scan a receipt" })).toBeVisible();
  });

  test("one lime indicator marks the current page and follows the menu the pointer is in", async ({ page }) => {
    await seedOne(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/app");
    const nav = page.getByRole("navigation", { name: "Main" });
    const indicator = page.locator("[data-nav-indicator]");
    await expect(indicator).toHaveCount(1);
    await expect(nav.getByRole("link", { name: "Dashboard", exact: true }).locator("[data-nav-indicator]")).toHaveCount(1);
    await nav.getByRole("button", { name: "Product" }).hover();
    await expect(nav.getByRole("button", { name: "Product" }).locator("[data-nav-indicator]")).toHaveCount(1);
    await expect(indicator).toHaveCount(1);
    await page.goto("/");
    await expect(page.locator("[data-nav-indicator]")).toHaveCount(0);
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

test.describe("scanner is the front door", () => {
  test("a real scanned receipt lands on the dashboard announced and opened, and its claim opens from there", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r07-clean-hd.png");
    await expect(page.getByLabel("Store")).not.toHaveValue("", { timeout: 40_000 });
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("region", { name: "Return window", exact: true })).toBeVisible({ timeout: 40_000 });
    await page.getByRole("button", { name: "Save to my dashboard" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("status").filter({ hasText: /^Saved \d+ items? from / })).toBeVisible();
    await expect(page.getByRole("list", { name: /Protection timeline/ }).first()).toBeVisible();
    await expect(page.getByText(/Starter purchases and notices are made up/)).toHaveCount(0);
    const claim = page.getByRole("button", { name: "Build a claim" }).first();
    await claim.click();
    await expect(page.getByRole("dialog").getByRole("navigation", { name: "Claim steps" })).toBeVisible();
  });
});
