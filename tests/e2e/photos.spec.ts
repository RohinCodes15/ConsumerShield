import sharp from "sharp";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const SIX_MIB = 6 * 1024 * 1024;

// A 12 MP landscape photo: the Costco fixture lying on a noisy table, tagged as a phone JPEG.
async function phonePhoto(): Promise<Buffer> {
  const receipt = await sharp("bench/receipts/r07-clean-hd.png").resize({ width: 2200 }).rotate(4, { background: "#cfcac2" }).toBuffer();
  const table = await sharp({ create: { width: 4032, height: 3024, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 30 } } } as unknown as Parameters<typeof sharp>[0]).png().toBuffer();
  return sharp(table).composite([{ input: receipt, gravity: "center" }]).jpeg({ quality: 92 }).toBuffer();
}

const chooseFile = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) => page.getByLabel("Receipt file").setInputFiles(file);
const emptyDashboard = (page: Page) => page.addInitScript(() => localStorage.setItem("consumershield.demo.v1", "[]"));

test.describe("receipt files", () => {
  test("a standard 12 MP phone photo is scaled in the browser and still read", async ({ page }) => {
    test.setTimeout(90_000);
    const photo = await phonePhoto();
    expect(photo.length).toBeGreaterThan(2 * 1024 * 1024);
    await emptyDashboard(page);
    await page.goto("/");
    const upload = page.waitForRequest((r) => r.url().endsWith("/api/extract"));
    await chooseFile(page, { name: "IMG_0412.JPG", mimeType: "image/jpeg", buffer: photo });
    const sent = Number((await (await upload).allHeaders())["content-length"]);
    expect(sent).toBeGreaterThan(0);
    expect(sent).toBeLessThan(photo.length);
    expect(sent).toBeLessThan(SIX_MIB);
    await expect(page.getByLabel("Store")).toHaveValue(/costco/i, { timeout: 60_000 });
  });

  test("repeated uploads send exactly one extraction request each and Start over returns to the dropzone", async ({ page }) => {
    test.setTimeout(120_000);
    const photo = await sharp("bench/receipts/r13-clean-hd.png").png().toBuffer();
    let posts = 0;
    page.on("request", (r) => { if (r.url().endsWith("/api/extract") && r.method() === "POST") posts++; });
    await emptyDashboard(page);
    await page.goto("/");
    for (let round = 1; round <= 2; round++) {
      await chooseFile(page, { name: `r13-${round}.png`, mimeType: "image/png", buffer: photo });
      // The previous review is still fading out for a moment, so wait for this round's own request first.
      await expect.poll(() => posts).toBe(round);
      await expect(page.getByLabel("Store")).toHaveValue(/walmart/i, { timeout: 60_000 });
      await page.waitForTimeout(1_000);
      expect(posts).toBe(round);
      await page.getByRole("button", { name: "Start over" }).click();
      await expect(page.getByRole("button", { name: "Choose a receipt" })).toBeVisible();
    }
  });

  test("Cancel during reading aborts the request and returns to the dropzone", async ({ page }) => {
    await page.route("**/api/extract", () => { /* never answers: the request stays in flight */ });
    const aborted = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/extract"));
    await page.goto("/");
    await chooseFile(page, { name: "slow.png", mimeType: "image/png", buffer: await sharp("bench/receipts/r02-clean.png").png().toBuffer() });
    await page.getByRole("button", { name: "Cancel" }).click();
    expect((await aborted).failure()?.errorText).toMatch(/ABORTED/i);
    await expect(page.getByRole("button", { name: "Choose a receipt" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  });

  const rejected: [string, { name: string; mimeType: string; buffer: Buffer }, RegExp][] = [
    ["a text file", { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a receipt") }, /isn't supported/],
    ["a HEIC photo", { name: "IMG_1.HEIC", mimeType: "image/heic", buffer: Buffer.alloc(2048, 1) }, /HEIC/],
    ["a PDF over 2 MB", { name: "big.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(2 * 1024 * 1024 + 1, 1) }, /2 MB/],
    ["an empty file", { name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) }, /empty/],
  ];
  for (const [label, file, message] of rejected) {
    test(`${label} is refused with a clear message and nothing is sent`, async ({ page }) => {
      let posts = 0;
      page.on("request", (r) => { if (r.url().endsWith("/api/extract")) posts++; });
      await page.goto("/");
      await chooseFile(page, file);
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
      expect(posts).toBe(0);
    });
  }

  test("an image that is not really an image is rejected by the server with a readable message", async ({ page }) => {
    await page.goto("/");
    await chooseFile(page, { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("MZ this is not a png at all, just text pretending") });
    await expect(page.getByRole("alert").filter({ hasText: /not a JPG, PNG or PDF|could not|couldn't|unsupported/i })).toBeVisible({ timeout: 15_000 });
  });
});
