import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const KEY = "consumershield:purchases:v2";

// Fixed answers from the recall services, so tests don't depend on government sites being up.
async function mockRecalls(page: Page, { fail = false } = {}) {
  await page.route("https://www.saferproducts.gov/**", (route) => {
    if (fail) return route.abort();
    const q = new URL(route.request().url()).searchParams.get("ProductName") ?? "";
    const body = /heater/i.test(q)
      ? [{ RecallID: 1, RecallNumber: "27054", RecallDate: "2026-10-29T00:00:00", Title: "DREO Recalls DR-HSH015 Space Heaters Due to Fire and Burn Hazards", URL: "https://www.cpsc.gov/Recalls", Products: [{ Name: "DREO Space Heaters", Model: "DR-HSH015" }], Hazards: [{ Name: "The heaters can overheat and ignite." }], Remedies: [{ Name: "Stop using it and contact DREO for a free replacement." }] }]
      : [];
    return route.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("https://api.fda.gov/**", (route) => {
    if (fail) return route.abort();
    const url = decodeURIComponent(route.request().url());
    if (!/blueberries/i.test(url)) return route.fulfill({ status: 404, json: { error: { code: "NOT_FOUND" } }, headers: { "access-control-allow-origin": "*" } });
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { results: [{ recall_number: "H-0223-2027", product_description: "Great Value Organic Blueberries, Net Wt 10 OZ", reason_for_recall: "Potential E. coli O145:H28 contamination.", recalling_firm: "Frutas y Hortalizas del Sur", report_date: "20261125", classification: "Class I" }] },
    });
  });
}

async function scanPhoto(page: Page) {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/photo-receipt.jpg");
  await expect(page.getByRole("heading", { name: "Check what we read" })).toBeVisible({ timeout: 45_000 });
}

test.beforeEach(async ({ page }) => mockRecalls(page));

test.describe("scanning", () => {
  test("reads a phone photo of a receipt and drops the card details", async ({ page }) => {
    await scanPhoto(page);
    await expect(page.getByText("3 lines with card or payment details removed")).toBeVisible();
    await expect(page.getByLabel("Store")).toHaveValue("Northgate Market");
    await expect(page.getByLabel("Date")).toHaveValue("2026-12-04");
    await expect(page.getByLabel("Item 1 name")).toHaveValue("Dreo Space Heater");
    await expect(page.getByLabel("Item 5 name")).toHaveValue("Paper Towels 6pk");
    expect(await page.content()).not.toMatch(/4539|6467/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });

  test("checks for recalls, saves, and never stores card numbers", async ({ page }) => {
    await scanPhoto(page);
    await page.getByRole("button", { name: "Check for recalls" }).click();
    await expect(page.getByRole("heading", { name: "2 items have a possible recall" })).toBeVisible();
    await expect(page.getByText(/DREO Recalls DR-HSH015/)).toBeVisible();
    await page.getByRole("button", { name: "Save and keep watching" }).click();
    await expect(page).toHaveURL(/\/app\/receipts#/);
    const stored = await page.evaluate((k) => localStorage.getItem(k), KEY);
    expect(stored).toContain("Northgate Market");
    expect(stored).not.toMatch(/4539|6467|visa/i);
  });

  test("the sample receipt works too", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Grocery sample receipt" }).click();
    await expect(page.getByLabel("Item 2 name")).toHaveValue("Organic Blueberries", { timeout: 45_000 });
  });

  test("items can be fixed, removed and added before checking", async ({ page }) => {
    await scanPhoto(page);
    await page.getByRole("button", { name: "Remove Bananas" }).click();
    await page.getByRole("button", { name: "+ Add an item" }).click();
    await page.getByLabel("Item 5 name").fill("Kids Bike Helmet");
    await page.getByRole("button", { name: "Check for recalls" }).click();
    await expect(page.getByText("Kids Bike Helmet")).toBeVisible();
    await expect(page.getByText("Bananas")).toHaveCount(0);
  });

  test("rejects a file that isn't a photo", async ({ page }) => {
    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await expect(page.getByRole("alert").filter({ hasText: "isn't a photo" })).toBeVisible();
  });

  test("an unreadable image gives a clear message", async ({ page }) => {
    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles({ name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not really a jpeg") });
    await expect(page.getByRole("alert").filter({ hasText: "couldn't be opened" })).toBeVisible();
  });

  test("says so when the recall lists can't be reached", async ({ page }) => {
    await page.unrouteAll();
    await mockRecalls(page, { fail: true });
    await scanPhoto(page);
    await page.getByRole("button", { name: "Check for recalls" }).click();
    await expect(page.getByText("Couldn't check").first()).toBeVisible();
  });
});

test.describe("saved receipts", () => {
  async function saveGrocery(page: Page) {
    await scanPhoto(page);
    await page.getByRole("button", { name: "Check for recalls" }).click();
    await page.getByRole("button", { name: "Save and keep watching" }).click();
    await expect(page).toHaveURL(/\/app\/receipts#/);
  }

  test("starts empty", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "No receipts yet" })).toBeVisible();
  });

  test("after saving, the receipt opens with everything on it", async ({ page }) => {
    await saveGrocery(page);
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name: "Northgate Market" })).toBeVisible();
    await expect(sheet.getByText(/^Organic Blueberries/).first()).toBeVisible();
    await expect(sheet.getByText("$85.25")).toBeVisible();
    await expect(sheet.getByText(/DREO Recalls DR-HSH015/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /Northgate Market/ })).toBeVisible();
  });

  test("a saved receipt can be edited and deleted", async ({ page }) => {
    await saveGrocery(page);
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: "Edit receipt" }).click();
    await sheet.getByLabel("Store or provider").fill("Northgate Market #2");
    await sheet.getByRole("button", { name: "Save changes" }).click();
    await expect(sheet.getByRole("heading", { name: "Northgate Market #2" })).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await sheet.getByRole("button", { name: "Delete receipt" }).click();
    await expect(page.getByRole("heading", { name: "No receipts yet" })).toBeVisible();
  });

  test("recall alert: steps, edit and copy the message, mark sent", async ({ page, context, browserName }) => {
    await saveGrocery(page);
    await page.goto("/app");
    await page.getByRole("button", { name: "See what to do" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Stop using it until you know")).toBeVisible();
    await expect(dialog.getByLabel(/Message for the store/)).toHaveValue(/CPSC recall 27054/);
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await dialog.getByLabel(/Message for the store/).fill("My own words");
      await dialog.getByRole("button", { name: "Copy message" }).click();
      await expect(dialog.getByText(/^Copied\./)).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("My own words");
    }
    await dialog.getByRole("button", { name: "Mark as sent" }).click();
    await expect(dialog.getByText("Marked as sent")).toBeVisible();
  });

  test("a dental receipt is filed as medical and shows up to claim", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Dental sample receipt" }).click();
    await expect(page.getByLabel("Category")).toHaveValue("medical", { timeout: 45_000 });
    await expect(page.getByText("Insurance paid $168.00.")).toBeVisible();
    await page.getByRole("button", { name: "Save receipt" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await page.getByRole("link", { name: "Taxes & claims" }).click();
    await expect(page.getByRole("button", { name: /Bright Smile Dental/ })).toContainText("Not sent yet");
  });

  test("a gas receipt is filed as fuel with gallons", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Gas sample receipt" }).click();
    await expect(page.getByLabel("Category")).toHaveValue("fuel", { timeout: 45_000 });
    await expect(page.getByText(/10.532 gallons at \$3.459/)).toBeVisible();
  });

  test("broken saved data starts fresh instead of crashing", async ({ page }) => {
    await page.goto("/");
    await page.evaluate((k) => localStorage.setItem(k, "{broken"), KEY);
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "No receipts yet" })).toBeVisible();
  });
});

test.describe("with example receipts", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Load example receipts" }).click();
    await expect(page.getByText("Example receipts are loaded.")).toBeVisible();
  });

  test("overview lists what needs attention, including a real recall", async ({ page }) => {
    await expect(page.getByText("Possible recall: Dreo Space Heater")).toBeVisible();
    await expect(page.getByText(/items? to restock/)).toBeVisible();
    await expect(page.getByText(/dental checkup is due/)).toBeVisible();
  });

  test("plan builds a shopping list and flags a cheaper store", async ({ page }) => {
    await page.getByRole("link", { name: "Plan" }).click();
    const list = page.getByRole("article").filter({ hasText: "Northgate Market" });
    await expect(list.getByText("Whole Milk 1 Gal")).toBeVisible();
    await expect(list.getByText("$3.29 at Valley Foods")).toBeVisible();
    await list.getByRole("checkbox").first().check();
    await expect(page.getByText(/Your usual order: Large Pepperoni Pizza/)).toBeVisible();
    await expect(page.getByText("Dental checkup")).toBeVisible();
  });

  test("spending shows months, categories and a table view", async ({ page }) => {
    await page.getByRole("link", { name: "Spending" }).click();
    await expect(page.getByRole("list", { name: "Spending per month" }).getByRole("listitem")).toHaveCount(6);
    await page.getByRole("button", { name: "This year" }).click();
    await expect(page.getByText("Groceries")).toBeVisible();
    await page.getByText("Show as a table").click();
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("claims can be updated and receipts exported", async ({ page }) => {
    await page.getByRole("link", { name: "Taxes & claims" }).click();
    await page.getByRole("button", { name: /Bright Smile Dental/ }).click();
    await page.getByRole("dialog").getByLabel("Status").selectOption("paid");
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: /Bright Smile Dental/ })).toContainText("Paid back");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Everything" }).click()]);
    expect(download.suggestedFilename()).toBe("receipts-all.csv");
  });

  test("receipts can be searched and filtered", async ({ page }) => {
    await page.getByRole("link", { name: "Receipts", exact: true }).click();
    await page.getByLabel("Search receipts").fill("pepperoni");
    await expect(page.getByRole("button", { name: /Luigi's Pizzeria/ })).toHaveCount(6);
    await page.getByLabel("Search receipts").fill("");
    await page.getByLabel("Category").selectOption("fuel");
    await expect(page.getByRole("button", { name: /Shell/ })).toHaveCount(9);
  });

  test("examples can be removed", async ({ page }) => {
    await page.getByRole("button", { name: "Remove examples" }).click();
    await expect(page.getByRole("heading", { name: "No receipts yet" })).toBeVisible();
  });

  for (const path of ["/app", "/app/receipts", "/app/plan", "/app/spending", "/app/taxes"]) {
    test(`${path} has no serious accessibility issues and no sideways scroll`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(800);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    });
  }
});

test.describe("home page quality", () => {
  test("no sideways scroll on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });

  test("home has no serious accessibility issues", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(800);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
});
