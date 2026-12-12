import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const scanSample = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Scan a sample receipt" }).click();
  await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 6000 });
};

test.describe("landing and scan", () => {
  test("states the value in the headline and scans a sample receipt", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("return window, recall or refund");
    await scanSample(page);
    const scan = page.locator("#scan");
    await expect(scan.getByText("Return by")).toBeVisible();
    await expect(scan.getByText(/Return window closes in/)).toBeVisible();
    await expect(scan.getByText(/Real return and warranty terms vary/)).toBeVisible();
  });

  test("saving a scan adds it to the dashboard", async ({ page }) => {
    await scanSample(page);
    await page.getByRole("button", { name: "Save to my dashboard" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("need");
    await expect(page.getByText("Warmly Space Heater").first()).toBeVisible();
  });

  test("scan another cycles to a different sample", async ({ page }) => {
    await scanSample(page);
    await page.getByRole("button", { name: "Scan another" }).click();
    await expect(page.getByText("Hearth & Co.").first()).toBeVisible();
  });

  test("rejects an unsupported file type with a clear message", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await expect(page.getByRole("alert").filter({ hasText: "isn't supported" })).toBeVisible();
  });

  test("a real receipt photo goes from upload to review to protection results", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r01-clean-hd.png");
    await expect(page.getByLabel("Store")).toHaveValue("Target", { timeout: 30_000 });
    await expect(page.getByLabel("Item name").first()).not.toHaveValue("");
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /Confirm you checked/ })).toBeVisible();
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("region", { name: "Return window" })).toBeVisible({ timeout: 40_000 });
    await expect(page.getByText(/not proof the product is safe|Recall check unavailable|Possible match|listed in a recall/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Save to my dashboard" }).click();
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText("Your receipt").first()).toBeVisible();
  });

  test("a file that is not really an image shows a clear error and a manual path", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="file"]').setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("this is not an image at all") });
    await expect(page.getByRole("alert").filter({ hasText: /not a JPG, PNG or PDF/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Enter the details by hand" }).click();
    await expect(page.getByLabel("Store")).toBeVisible();
    await page.getByRole("button", { name: "Check protection" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
  });
});

const STORE_KEY = "consumershield.demo.v1";
const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const seedReceiptPurchase = async (page: Page, withClaims: boolean) => {
  const claim = { kind: "return", item: null, eligibility: "possible", deadline: isoIn(5), sources: ["https://www.apple.com/shop/help/returns_refund"], documents: ["Receipt or proof of purchase"], steps: ["Confirm the exact product on the official source."], draft: "Hello, I would like help checking return options for my purchase." };
  const purchase = { id: "real-1", merchant: "Apple", item: "Synthetic Gadget", price: 20, purchasedOn: isoIn(-9), returnDays: 14, warrantyMonths: 0, source: "receipt-scan",
    protection: { returnBy: isoIn(5), returnStatus: "estimated", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...(withClaims ? { claims: [claim] } : {}) } };
  await page.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [STORE_KEY, JSON.stringify([purchase])]);
};

test.describe("saved claim guidance", () => {
  test("a real receipt claim shows API guidance and survives a reload", async ({ page }) => {
    await seedReceiptPurchase(page, true);
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Possibly eligible\. This is an estimate/)).toBeVisible();
    await expect(dialog.getByRole("link", { name: /apple\.com\/shop\/help\/returns_refund/ })).toBeVisible();
    await expect(dialog.getByText("Confirm the exact product on the official source.")).toBeVisible();
    // The message is rebuilt from the saved merchant and date. The old save carried its own text, which migration drops.
    await dialog.getByRole("navigation", { name: "Claim steps" }).getByRole("button", { name: "Message", exact: true }).click();
    await expect(dialog.getByLabel(/Your message/)).toHaveValue(/I purchased these items from Apple on \d{4}-\d{2}-\d{2}[\s\S]*return or exchange is possible/);
    const stored = await page.evaluate(() => Object.entries(localStorage).map(([k, v]) => `${k}=${v}`).join("\n"));
    expect(stored).not.toContain("help checking return options");
    expect(stored).not.toMatch(/"draft"/);
    await page.reload();
    await page.getByRole("button", { name: "Start a return" }).click();
    await expect(page.getByRole("dialog").getByText(/Possibly eligible/)).toBeVisible();
  });

  test("an older save without guidance asks for a re-scan instead of showing demo templates", async ({ page }) => {
    await seedReceiptPurchase(page, false);
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Scan the receipt again/)).toBeVisible();
    await expect(dialog.getByText(/never guaranteed/)).toBeHidden();
  });
});

test.describe("landing interactions", () => {
  test("product menu opens on hover, via keyboard, and Escape restores focus", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Product" });
    await trigger.hover();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Product menu" }).getByRole("link", { name: /Return windows/ })).toBeVisible();
    await page.mouse.move(700, 700);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("mobile menu opens, expands a group and closes with Escape", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await menu.getByRole("button", { name: "Product" }).click();
    await expect(menu.getByRole("link", { name: /Receipt scanning/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("live ticker is labelled demo and hides after leaving the hero", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const ticker = page.getByRole("region", { name: "Demo activity" });
    await expect(ticker).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 2400));
    await expect.poll(async () => (await ticker.boundingBox())?.y ?? 0).toBeGreaterThan(890);
  });

  test("hero counter reflects purchases saved on this device", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Purchases watched on this device")).toBeVisible();
    await expect(page.locator("#hero [aria-live=polite]").first()).toHaveText("6");
  });

  test("recommendation picker validates, then matches a demo recall by item name", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("section[aria-labelledby=rec-heading]");
    await section.getByRole("button", { name: /Show me what you/ }).click();
    await expect(section.getByRole("alert")).toContainText("Enter what you bought");
    await section.getByPlaceholder(/What did you buy/).fill("air fryer");
    await section.getByRole("button", { name: /Show me what you/ }).click();
    await expect(section.getByRole("alert")).toContainText("Pick at least one");
    await section.getByRole("button", { name: "Something might be recalled" }).click();
    await section.getByRole("button", { name: /Show me what you/ }).click();
    await expect(section.getByText("Possible recall match (demo)")).toBeVisible();
    await expect(section.getByText(/not a real recall/)).toBeVisible();
  });

  test("alert timing preview switches with the day threshold", async ({ page }) => {
    await page.goto("/");
    const days = page.getByLabel("Days before the window closes");
    await days.fill("3");
    await expect(page.getByText("Stay quiet for now")).toBeVisible();
    await days.fill("10");
    await expect(page.getByText("Show it at the top of the dashboard")).toBeVisible();
  });

  test("sample message dialog shows a draft and closes", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "See a sample message" }).click();
    const dialog = page.getByRole("dialog", { name: "Sample claim message" });
    await expect(dialog).toContainText("Warmly Space Heater");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test.describe("dashboard and claims", () => {
  test("shows labelled demo data and ranked alerts", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Demo data.", { exact: true })).toBeVisible();
    await expect(page.getByText(/Possible recall match \(demo data\)/)).toBeVisible();
    await expect(page.getByText(/This is a made-up notice, not a real recall/)).toBeVisible();
  });

  test("shows three alerts first and reveals the rest on request", async ({ page }) => {
    await page.goto("/app");
    const cards = page.locator("section[aria-labelledby=attention-title] > ul > li");
    await expect(cards).toHaveCount(3);
    await page.getByRole("button", { name: /^Show \d+ more$/ }).click();
    expect(await cards.count()).toBeGreaterThan(3);
    await expect(page.getByRole("button", { name: "Show fewer" })).toBeVisible();
  });

  test("guided claim: open, copy, mark sent, close with Escape", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/app");
    await page.getByRole("button", { name: /Start a return|See what to ask for|Ask about coverage|Ask for an adjustment/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/never guaranteed/)).toBeVisible();
    await dialog.getByRole("button", { name: "Copy message" }).click();
    await expect(dialog.getByText(/^Copied\./)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Please let me know the next steps");
    await dialog.getByRole("button", { name: "Mark as sent" }).click();
    await expect(dialog.getByText("Marked as sent")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Claim sent").first()).toBeVisible();
  });

  test("can change the request type inside the claim", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).first().click();
    await page.getByRole("button", { name: "Change request" }).click();
    await page.getByRole("radio", { name: "Use the warranty" }).click();
    await expect(page.getByRole("heading", { name: "Use the warranty" })).toBeVisible();
  });

  test("purchase rows expand and can be removed; reset restores the demo", async ({ page }) => {
    await page.goto("/app");
    const row = page.locator("details", { hasText: "Linen Throw Blanket" });
    await row.locator("summary").click();
    await expect(row.getByRole("list", { name: /Protection timeline for Linen Throw Blanket/ }).getByRole("button", { name: /Return window/ })).toBeVisible();
    await row.getByRole("button", { name: "Remove this purchase" }).click();
    await expect(page.getByText("Linen Throw Blanket")).toHaveCount(0);
    await page.getByRole("button", { name: "Reset demo" }).click();
    await expect(page.getByText("Linen Throw Blanket")).toBeVisible();
  });

  test("data survives a reload", async ({ page }) => {
    await page.goto("/app");
    await page.locator("details", { hasText: "Linen Throw Blanket" }).locator("summary").click();
    await page.getByRole("button", { name: "Remove this purchase" }).click();
    await page.reload();
    await expect(page.getByText("Linen Throw Blanket")).toHaveCount(0);
  });

  test("corrupt storage is set aside with a notice, never replaced by demo data", async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem("consumershield.purchases.v2")) localStorage.setItem("consumershield.demo.v1", "{not json"); });
    await page.goto("/app");
    await expect(page.getByRole("status").filter({ hasText: /couldn't be read/ })).toBeVisible();
    await expect(page.getByText("Northline Wireless Headphones")).toHaveCount(0);
    const aside = await page.evaluate(() => localStorage.getItem("consumershield.quarantine.v1"));
    expect(aside).toContain("{not json");
  });
});

test.describe("responsive and motion", () => {
  test("no horizontal overflow at 390px on either page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/", "/app"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, path).toBe(false);
    }
  });

  test("reduced motion shortens the scan and hides the sweep", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Scan a sample receipt" }).click();
    await expect(page.getByRole("button", { name: "Save to my dashboard" })).toBeVisible({ timeout: 1500 });
  });

  test("reduced motion shows the hero headline at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const lastWord = page.locator("#hero-heading span").last();
    await expect.poll(() => lastWord.evaluate((el) => getComputedStyle(el).opacity), { timeout: 300 }).toBe("1");
  });
});

test.describe("accessibility", () => {
  for (const path of ["/", "/app"]) {
    test(`${path} has no serious or critical axe violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }

  test("claim dialog has no serious or critical axe violations", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Start a return" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    // The dialog fades in; axe must measure contrast on the settled state.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    const results = await new AxeBuilder({ page }).include("dialog").withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html} ${v.nodes[0]?.any[0]?.message}`)).toEqual([]);
  });
});
