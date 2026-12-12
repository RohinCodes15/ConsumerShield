import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const V2 = "consumershield.purchases.v2";
const isoIn = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const APPLE = "https://www.apple.com/shop/help/returns_refund";
const NOTICE = "https://www.cpsc.gov/Recalls/2026/test-cooker";
const DOCS = ["Receipt or proof of purchase", "Product model and serial number", "Photos and a description of the issue"];
const source = { url: APPLE, verification: "verified", retrievedOn: isoIn(-10), effectiveOn: null, quote: "Most items can be returned within 14 days." };
const base = { price: 49, returnDays: 0, warrantyMonths: 0, source: "receipt-scan" };
const prot = (over: object) => ({ returnBy: null, returnStatus: "unknown", warrantyEnds: null, warrantyStatus: "unknown", recalls: [], recallCheck: "ok", ...over });
const claim = (over: object) => ({ kind: "return", item: "x", eligibility: "possible", deadline: null, sources: [APPLE], documents: DOCS, steps: [], ...over });

const PURCHASES = [
  { ...base, id: "open1", merchant: "Apple", item: "Apple case", purchasedOn: isoIn(-5),
    protection: prot({ returnBy: isoIn(9), returnStatus: "estimated", returnSource: source, returnBasis: "14 days from purchase.", claims: [claim({ item: "Apple case", deadline: isoIn(9), steps: ["14 days from purchase.", "Opened electronics can be refused.", "Confirm the exact product on the official source.", "Keep a copy of any response."], stepOrigins: ["ours", "ours", "ours", "ours"] }), claim({ kind: "warranty", item: "Apple case", eligibility: "missing-information", sources: [], steps: ["No verified warranty term for this item. Check the manual or the maker's site.", "Confirm the exact product on the official source."], stepOrigins: ["ours", "ours"] })] }) },
  { ...base, id: "old1", merchant: "Old Shop", item: "Old Kettle", purchasedOn: isoIn(-60),
    protection: prot({ returnBy: isoIn(-30), returnStatus: "estimated", returnSource: source, claims: [claim({ item: "Old Kettle", eligibility: "expired", deadline: isoIn(-30), steps: ["14 days from purchase."], stepOrigins: ["source"] })] }) },
  { ...base, id: "unk1", merchant: "Unlisted Shop", item: "Mystery Fan", purchasedOn: isoIn(-8),
    protection: prot({ claims: [claim({ item: "Mystery Fan", eligibility: "missing-information", sources: [], steps: ["No verified return policy for this store."], stepOrigins: ["ours"] })] }) },
  { ...base, id: "rec1", merchant: "Kitchen Co", item: "Dash Pressure Cooker", purchasedOn: isoIn(-20),
    protection: prot({ recalls: [{ title: "Dash Recalls Pressure Cookers", url: NOTICE, publishedOn: "2026-10-01", level: "possible", source: "cpsc", noticeId: "26-100", hazard: "Lid can detach during use.", remedy: "Free replacement lid" }],
      claims: [claim({ kind: "recall", item: "Dash Pressure Cooker", sources: [NOTICE], steps: ["A candidate notice is not confirmation that your unit is affected.", "Free replacement lid", "Product name matches"], stepOrigins: ["ours", "source", "ours"] })] }) },
];

const seed = (page: Page) => page.addInitScript(([key, value]) => { if (!localStorage.getItem("seeded")) { localStorage.setItem(key, value); localStorage.setItem("seeded", "1"); } }, [V2, JSON.stringify({ version: 2, purchases: PURCHASES })]);
const row = (page: Page, item: string) => page.locator("details", { hasText: item }).first();
const openClaim = async (page: Page, item: string): Promise<Locator> => {
  await seed(page);
  await page.goto("/app");
  await row(page, item).locator("summary").click();
  await row(page, item).getByRole("button", { name: "Build a claim" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
};
const step = (dialog: Locator, name: string) => dialog.getByRole("navigation", { name: "Claim steps" }).getByRole("button", { name, exact: true });
const settle = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));

test.describe("check step", () => {
  test("opens on Check with the estimate, deadline, status and official source", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await expect(step(dialog, "Check")).toHaveAttribute("aria-current", "step");
    await expect(dialog.getByText(/Possibly eligible\. This is an estimate, not a confirmation\./)).toBeVisible();
    await expect(dialog.getByText(/Deadline: /)).toBeVisible();
    await expect(dialog.getByRole("link", { name: /apple\.com\/shop\/help\/returns_refund/ }).first()).toHaveAttribute("href", APPLE);
    await expect(dialog.getByText(/Retrieved /)).toBeVisible();
  });

  test("only text taken from the notice is attributed to it; our own wording says so", async ({ page }) => {
    const dialog = await openClaim(page, "Dash Pressure Cooker");
    const steps = dialog.getByRole("list", { name: "Next steps" }).getByRole("listitem");
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(1)).toContainText("Free replacement lid");
    await expect(steps.nth(1).getByRole("link", { name: /From the official source/ })).toHaveAttribute("href", NOTICE);
    await expect(steps.nth(0).getByRole("link")).toHaveCount(0);
    await expect(steps.nth(0)).toContainText("ConsumerShield checklist");
  });

  test("return steps are never labelled as the official source's own words", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await expect(dialog.getByRole("link", { name: /From the official source/ })).toHaveCount(0);
  });

  test("the step panel has an accessible name that changes with the step", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await expect(dialog.getByRole("group", { name: "Step 1 of 3: Check" })).toBeVisible();
    await dialog.getByRole("button", { name: "Continue to evidence" }).click();
    await expect(dialog.getByRole("group", { name: "Step 2 of 3: Evidence" })).toBeVisible();
    await expect(dialog.getByRole("group", { name: "Step 2 of 3: Evidence" })).toBeFocused();
  });
});

test.describe("evidence step", () => {
  test("separates what is on file from what you bring, and ticking is yours alone", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await dialog.getByRole("button", { name: "Continue to evidence" }).click();
    await expect(step(dialog, "Evidence")).toHaveAttribute("aria-current", "step");
    const onFile = dialog.getByRole("list", { name: "On file" });
    await expect(onFile).toContainText("Store: Apple");
    await expect(onFile).toContainText("Purchase date");
    await expect(onFile).toContainText("Price on receipt: $49.00");
    await expect(onFile).not.toContainText("Receipt or proof of purchase");
    const bring = dialog.getByRole("group", { name: "You bring" });
    for (const label of DOCS) await expect(bring.getByRole("checkbox", { name: new RegExp(label) })).not.toBeChecked();
    await expect(bring).toContainText(/receipt image and text are not stored/i);
    await bring.getByRole("checkbox", { name: /Receipt or proof of purchase/ }).check();
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await dialog.getByRole("button", { name: "Continue to evidence" }).click();
    await expect(bring.getByRole("checkbox", { name: /Receipt or proof of purchase/ })).toBeChecked();
  });

  test("a recall claim shows hazard and remedy as the notice words them, and only a possible match", async ({ page }) => {
    const dialog = await openClaim(page, "Dash Pressure Cooker");
    await step(dialog, "Evidence").click();
    const onFile = dialog.getByRole("list", { name: "On file" });
    await expect(onFile).toContainText("Hazard (from the notice): Lid can detach during use.");
    await expect(onFile).toContainText("Remedy (from the notice): Free replacement lid");
    await expect(onFile).toContainText("Match: Possible match, not confirmed");
  });
});

test.describe("message step", () => {
  test("details typed on the evidence step appear in the draft; manual edits are kept until rebuilt", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Evidence").click();
    await dialog.getByLabel(/Order or receipt number/).fill("ORD-4412");
    await dialog.getByLabel(/What went wrong/).fill("Hinge snapped");
    await step(dialog, "Message").click();
    const message = dialog.getByLabel(/Your message/);
    await expect(message).toHaveValue(/Hello, I purchased Apple case from Apple on \d{4}-\d{2}-\d{2}/);
    await expect(message).toHaveValue(/Order or receipt number: ORD-4412/);
    await expect(message).toHaveValue(/What happened: Hinge snapped/);
    await expect(message).not.toHaveValue(/\$/);
    await expect(dialog.getByRole("button", { name: "Rebuild from my details" })).toHaveCount(0);
    await message.fill("My own words.");
    await step(dialog, "Evidence").click();
    await dialog.getByLabel(/Order or receipt number/).fill("ORD-9999");
    await step(dialog, "Message").click();
    await expect(message).toHaveValue("My own words.");
    await dialog.getByRole("button", { name: "Rebuild from my details" }).click();
    await expect(message).toHaveValue(/ORD-9999/);
  });

  test("changing details after editing the message warns that they are not in it", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Message").click();
    await dialog.getByLabel(/Your message/).fill("My own words.");
    await expect(dialog.getByText(/details you changed since are not in it/)).toHaveCount(0);
    await step(dialog, "Evidence").click();
    await dialog.getByLabel(/Order or receipt number/).fill("ORD-1");
    await step(dialog, "Message").click();
    await expect(dialog.getByText(/details you changed since are not in it/)).toBeVisible();
    await dialog.getByRole("button", { name: "Rebuild from my details" }).click();
    await expect(dialog.getByText(/details you changed since are not in it/)).toHaveCount(0);
  });

  test("copying again after marking as sent keeps it marked as sent", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Message").click();
    await dialog.getByRole("button", { name: "Mark as sent" }).click();
    await dialog.getByRole("button", { name: "Copy message" }).click();
    await expect(dialog.getByText("Marked as sent")).toBeVisible();
    const saved = (await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), V2)).purchases.find((p: { id: string }) => p.id === "open1");
    expect(saved.claim.sent).toBe(true);
  });

  test("copy puts the edited message on the clipboard and says what it is not", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Message").click();
    await expect(dialog.getByText(/never guaranteed/)).toBeVisible();
    await expect(dialog.getByText(/stay in this window\. They are not saved/)).toBeVisible();
    await dialog.getByLabel(/Your message/).fill("Hello, please help. ORD-77");
    await dialog.getByRole("button", { name: "Copy message" }).click();
    await expect(dialog.getByText(/^Copied\./)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Hello, please help. ORD-77");
  });

  test("expired and unknown claims say so, show no invented date, and can still be copied", async ({ page }) => {
    const expired = await openClaim(page, "Old Kettle");
    await expect(expired.getByText(/The window appears to have passed/)).toBeVisible();
    await expect(expired.getByText(/eligible/i)).toHaveCount(0);
    await step(expired, "Message").click();
    await expect(expired.getByText(/The date we estimated has passed/)).toBeVisible();
    await expect(expired.getByRole("button", { name: "Copy message" })).toBeEnabled();
    await page.keyboard.press("Escape");
    await row(page, "Mystery Fan").locator("summary").click();
    await row(page, "Mystery Fan").getByRole("button", { name: "Build a claim" }).click();
    const unknown = page.getByRole("dialog");
    await expect(unknown.getByText(/Not enough verified information/)).toBeVisible();
    await expect(unknown.getByText(/Deadline:/)).toHaveCount(0);
    await step(unknown, "Message").click();
    await expect(unknown.getByText(/could not verify a window/)).toBeVisible();
  });
});

test.describe("privacy", () => {
  test("typed details, the draft and the ticks are never written to browser storage", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Evidence").click();
    await dialog.getByRole("group", { name: "You bring" }).getByRole("checkbox").first().check();
    await dialog.getByLabel(/Order or receipt number/).fill("ORD-SECRET-1");
    await dialog.getByLabel(/Model and serial number/).fill("SN-SECRET-2");
    await dialog.getByLabel(/What went wrong/).fill("PROBLEM-SECRET-3");
    await step(dialog, "Message").click();
    await dialog.getByRole("button", { name: "Copy message" }).click();
    await dialog.getByRole("button", { name: "Mark as sent" }).click();
    const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie }));
    for (const secret of ["ORD-SECRET-1", "SN-SECRET-2", "PROBLEM-SECRET-3", "Hello, I purchased", "Please confirm eligibility", "\"draft\""]) expect(stored).not.toContain(secret);
    const saved = (await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), V2)).purchases.find((p: { id: string }) => p.id === "open1");
    expect(saved.claim).toEqual({ reason: "return", startedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), sent: true });
    await page.reload();
    await row(page, "Apple case").locator("summary").click();
    await row(page, "Apple case").getByRole("button", { name: "Build a claim" }).click();
    await step(page.getByRole("dialog"), "Evidence").click();
    await expect(page.getByRole("dialog").getByLabel(/Order or receipt number/)).toHaveValue("");
    await expect(page.getByRole("dialog").getByRole("group", { name: "You bring" }).getByRole("checkbox").first()).not.toBeChecked();
  });
});

test.describe("motion, layout and accessibility", () => {
  test("reduced motion shows the same steps and content", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", baseURL: "http://localhost:3100" });
    const page = await context.newPage();
    const dialog = await openClaim(page, "Apple case");
    await dialog.getByRole("button", { name: "Continue to evidence" }).click();
    await expect(dialog.getByRole("list", { name: "On file" })).toContainText("Store: Apple");
    await dialog.getByRole("button", { name: "Continue to message" }).click();
    await expect(dialog.getByLabel(/Your message/)).toHaveValue(/Hello, I purchased/);
    await context.close();
  });

  test("steps change by keyboard and the dialog closes with Escape", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    await step(dialog, "Evidence").focus();
    await page.keyboard.press("Enter");
    await expect(step(dialog, "Evidence")).toHaveAttribute("aria-current", "step");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("no horizontal overflow inside the dialog down to 320px", async ({ page }) => {
    const dialog = await openClaim(page, "Apple case");
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of ["Check", "Evidence", "Message"]) {
        await step(dialog, name).click();
        expect(await dialog.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false);
      }
    }
  });

  for (const name of ["Check", "Evidence", "Message"]) {
    test(`axe finds no serious problems on the ${name} step`, async ({ page }) => {
      const dialog = await openClaim(page, "Dash Pressure Cooker");
      await step(dialog, name).click();
      await settle(page);
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page }).include("dialog").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    });
  }
});
