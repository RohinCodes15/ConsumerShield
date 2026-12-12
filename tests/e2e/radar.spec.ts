import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";

const V2 = "consumershield.purchases.v2";
const isoIn = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const CPSC_URL = "https://www.cpsc.gov/Recalls/2026/test-cooker";
const FDA_URL = "https://www.accessdata.fda.gov/scripts/ires/index.cfm";
const base = { price: 20, returnDays: 0, warrantyMonths: 0, source: "receipt-scan", purchasedOn: isoIn(-20) };
const prot = (over: object) => ({ returnBy: null, returnStatus: "unknown", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", recallSources: ["CPSC"], recallPartial: false, recallCheckedOn: isoIn(-3), ...over });

const PURCHASES = [
  { ...base, id: "none1", merchant: "Instant Store", item: "Desk Lamp", protection: prot({}) },
  { ...base, id: "listed1", merchant: "Kitchen Co", item: "Dash Pressure Cooker", protection: prot({ recalls: [{ title: "Dash Recalls Pressure Cookers", url: CPSC_URL, publishedOn: "2026-10-01", level: "listed", source: "cpsc", noticeId: "26-100", hazard: "Lid can detach during use.", remedy: "Free replacement lid", evidence: ["Model DPC-6 appears in the notice"] }] }) },
  { ...base, id: "fda1", merchant: "Grocer", item: "Crunch Granola", protection: prot({ recallSources: ["CPSC", "FDA food"], recalls: [{ title: "Crunch Foods: granola bars", url: FDA_URL, publishedOn: "2026-09-01", level: "possible", source: "fda", noticeId: "F-1", hazard: "Undeclared allergen" }] }) },
  { ...base, id: "part1", merchant: "Hardware", item: "Space Heater", protection: prot({ recallPartial: true, recallSources: ["CPSC"] }) },
  { ...base, id: "down1", merchant: "Tech Shop", item: "USB Hub", protection: prot({ recallCheck: "unavailable", recallSources: undefined, recallCheckedOn: isoIn(-3) }) },
];

const seed = (page: Page, purchases: unknown[] = PURCHASES) =>
  page.addInitScript(([key, value]) => { if (!localStorage.getItem("seeded")) { localStorage.setItem(key, value); localStorage.setItem("seeded", "1"); } }, [V2, JSON.stringify({ version: 2, purchases })]);
const radar = (page: Page) => page.getByRole("region", { name: "Recall Radar" });
const card = (page: Page, item: string) => radar(page).getByRole("article", { name: item });
const answer = (recall: unknown) => ({ ok: true, data: { items: [{ name: "x", recall }] } });
const mockProtect = (page: Page, handler: (route: Route) => Promise<void> | void) => page.route("**/api/protect", handler);
const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), V2);
const newNotice = { notice: { source: "cpsc", id: "26-200", title: "Instant Store lamps recalled for shock", url: "https://www.cpsc.gov/Recalls/2026/lamps", publishedOn: isoIn(-1), hazard: "Shock hazard", remedy: "Repair", productNames: [], firms: [], text: "", upcs: [], codeInfo: null }, level: "possible", score: 0.6, evidence: ["Product name matches"] };

test.describe("status and order", () => {
  test("counts each state in plain words and orders cards by what needs reading first", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    await expect(radar(page)).toContainText(/1\s+Listed in a recall notice/);
    await expect(radar(page)).toContainText(/1\s+Possible match, not confirmed/);
    await expect(radar(page)).toContainText(/1\s+No listed recall found/);
    await expect(radar(page)).toContainText(/1\s+Check incomplete/);
    await expect(radar(page)).toContainText(/1\s+Couldn't reach the recall databases/);
    const names = await radar(page).getByRole("article").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? e.querySelector("[data-product]")?.textContent));
    expect(names).toEqual(["Dash Pressure Cooker", "Crunch Granola", "Space Heater", "USB Hub", "Desk Lamp"]);
  });

  test("nothing animates while idle: the sweep only runs during a real request", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    await expect(radar(page).locator('[data-testid="radar-sweep"]')).toHaveAttribute("data-scanning", "false");
  });

  test("demo data gets no recall check and no re-check button", async ({ page }) => {
    await page.goto("/app");
    await expect(radar(page)).toContainText(/Demo data has no recall check/);
    await expect(radar(page).getByRole("button", { name: /Re-check/ })).toHaveCount(0);
  });
});

test.describe("evidence", () => {
  test("a listed notice shows the official link, hazard, remedy and why it matched", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    const c = card(page, "Dash Pressure Cooker");
    await c.getByRole("button", { name: /Dash Pressure Cooker/ }).click();
    await expect(c).toContainText("Lid can detach during use.");
    await expect(c).toContainText("Free replacement lid");
    await expect(c).toContainText("Model DPC-6 appears in the notice");
    await expect(c).toContainText(/Check your unit's serial number or date code/);
    await expect(c.getByRole("link", { name: "Read the official notice" })).toHaveAttribute("href", CPSC_URL);
  });

  test("an FDA match is only ever possible and links to a search, not a notice", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    const c = card(page, "Crunch Granola");
    await expect(c).toContainText("Possible match, not confirmed");
    await c.getByRole("button", { name: /Crunch Granola/ }).click();
    await expect(c).toContainText(/FDA notices are always shown as possible/);
    await expect(c.getByRole("link", { name: "Search FDA for this product" })).toHaveAttribute("href", FDA_URL);
    await expect(c).not.toContainText("Listed in a recall notice");
  });

  test("no match names the source and day, and never calls the product safe", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    const c = card(page, "Desk Lamp");
    await c.getByRole("button", { name: /Desk Lamp/ }).click();
    await expect(c).toContainText(/No listed recall found in CPSC as of/);
    await expect(c).toContainText(/not a safety result/i);
    for (const item of ["Space Heater", "USB Hub", "Crunch Granola", "Dash Pressure Cooker"]) await card(page, item).getByRole("button", { name: new RegExp(item) }).click();
    const text = (await radar(page).innerText()).replace(/not a safety result/gi, "");
    expect(text).not.toMatch(/\bsafe\b|\bsafety guaranteed|we'?re watching|monitoring|you('ll| will) (get|save)/i);
  });

  test("partial and unavailable checks say so plainly", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    await card(page, "Space Heater").getByRole("button", { name: /Space Heater/ }).click();
    await expect(card(page, "Space Heater")).toContainText(/did not answer, so this check is incomplete/);
    await card(page, "USB Hub").getByRole("button", { name: /USB Hub/ }).click();
    await expect(card(page, "USB Hub")).toContainText(/did not respond\. This is not a safety result/);
  });
});

test.describe("re-check", () => {
  test("a new notice appears, is saved with today's date, and earlier matches stay", async ({ page }) => {
    await seed(page);
    await mockProtect(page, (route) => route.fulfill({ json: answer({ status: "ok", matches: [newNotice], checked: ["CPSC"], partial: false }) }));
    await page.goto("/app");
    const c = card(page, "Desk Lamp");
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c).toContainText("Possible match, not confirmed");
    await expect(c.getByRole("status")).toContainText(/Re-check finished/);
    const saved = (await stored(page)).purchases.find((p: { id: string }) => p.id === "none1");
    expect(saved.protection.recalls[0]).toMatchObject({ noticeId: "26-200", hazard: "Shock hazard" });
    expect(saved.protection.recallCheckedOn).toBe(isoIn(0));
  });

  test("a re-check that finds nothing does not remove a listed notice", async ({ page }) => {
    await seed(page);
    await mockProtect(page, (route) => route.fulfill({ json: answer({ status: "ok", matches: [], checked: ["CPSC"], partial: false }) }));
    await page.goto("/app");
    const c = card(page, "Dash Pressure Cooker");
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c.getByRole("status")).toContainText(/Re-check finished/);
    await expect(c).toContainText("Listed in a recall notice");
    await expect(radar(page)).toContainText(/Model numbers and barcodes from the original scan are not kept/);
  });

  test("the sweep and the button follow the real request, and a second click sends nothing", async ({ page }) => {
    await seed(page);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    let requests = 0;
    await mockProtect(page, async (route) => { requests += 1; await gate; await route.fulfill({ json: answer({ status: "ok", matches: [], checked: ["CPSC"], partial: false }) }); });
    await page.goto("/app");
    const c = card(page, "Desk Lamp");
    const button = c.getByRole("button", { name: /Re-check this product|Checking/ });
    await button.click();
    await expect(radar(page).locator('[data-testid="radar-sweep"]')).toHaveAttribute("data-scanning", "true");
    await expect(c.getByRole("button", { name: /Checking/ })).toBeDisabled();
    await expect(c.getByRole("status")).toContainText(/Checking/);
    await c.getByRole("button", { name: /Checking/ }).click({ force: true }).catch(() => undefined);
    release();
    await expect(radar(page).locator('[data-testid="radar-sweep"]')).toHaveAttribute("data-scanning", "false");
    expect(requests).toBe(1);
  });

  test("a rate limit shows the server's message and changes nothing saved", async ({ page }) => {
    await seed(page);
    await mockProtect(page, (route) => route.fulfill({ status: 429, json: { ok: false, code: "rate-limited", message: "Too many checks. Wait 12 seconds and try again." } }));
    await page.goto("/app");
    const before = await page.evaluate((k) => localStorage.getItem(k), V2);
    const c = card(page, "Desk Lamp");
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c.getByRole("status")).toContainText("Too many checks. Wait 12 seconds and try again.");
    expect(await page.evaluate((k) => localStorage.getItem(k), V2)).toBe(before);
    await expect(c.getByRole("button", { name: "Re-check this product" })).toBeEnabled();
  });

  test("an upstream outage and a dropped connection are reported, not turned into a result", async ({ page }) => {
    await seed(page);
    await mockProtect(page, (route) => route.fulfill({ json: answer({ status: "unavailable", reason: "The official recall services did not respond. Try again later. This is not a safety result." }) }));
    await page.goto("/app");
    const c = card(page, "Desk Lamp");
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c.getByRole("status")).toContainText(/did not respond/);
    await expect(c).toContainText("No listed recall found");
    await page.unroute("**/api/protect");
    await mockProtect(page, (route) => route.abort());
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c.getByRole("status")).toContainText(/could not reach the server/i);
  });
});

test.describe("layout, motion and accessibility", () => {
  test("no horizontal overflow from 1280 down to 320", async ({ page }) => {
    await seed(page);
    await page.goto("/app");
    for (const width of [1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    }
  });

  test("reduced motion keeps every state and result readable", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", baseURL: "http://localhost:3100" });
    const page = await context.newPage();
    await seed(page);
    await mockProtect(page, (route) => route.fulfill({ json: answer({ status: "ok", matches: [newNotice], checked: ["CPSC"], partial: false }) }));
    await page.goto("/app");
    const c = card(page, "Desk Lamp");
    await c.getByRole("button", { name: "Re-check this product" }).click();
    await expect(c).toContainText("Possible match, not confirmed");
    await expect(c.getByRole("status")).toContainText(/Re-check finished/);
    await context.close();
  });

  for (const [name, setup] of [
    ["with listed and possible cards open", async (page: Page) => { for (const item of ["Dash Pressure Cooker", "Crunch Granola", "Desk Lamp"]) await card(page, item).getByRole("button", { name: new RegExp(item) }).click(); }],
    ["after a rate-limited re-check", async (page: Page) => { await mockProtect(page, (r) => r.fulfill({ status: 429, json: { ok: false, code: "rate-limited", message: "Too many checks. Wait 12 seconds and try again." } })); await card(page, "Space Heater").getByRole("button", { name: "Re-check this product" }).click(); await expect(card(page, "Space Heater").getByRole("status")).toContainText(/Too many/); }],
  ] as const) {
    test(`axe finds no serious problems ${name}`, async ({ page }) => {
      await seed(page);
      await page.goto("/app");
      await setup(page);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }
});
