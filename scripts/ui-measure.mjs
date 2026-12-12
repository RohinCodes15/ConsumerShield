// Usage: node scripts/ui-measure.mjs <baseUrl> <outDir>
// Captures screenshots at four widths plus load metrics. Uses only the public pages and the made-up sample receipt.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const [base = "http://localhost:3101", out = "docs/design/before", mode = "all"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const WIDTHS = [390, 768, 1024, 1440];
const iso = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const seed = { version: 2, purchases: [{ id: "s1", receiptId: "rcpt-1", lineKey: "rcpt-1:0", merchant: "Apple", item: "Apple USB-C case", price: 49, purchasedOn: iso(-5), returnDays: 14, warrantyMonths: 12, source: "receipt-scan",
  protection: { returnBy: iso(9), returnStatus: "estimated", warrantyEnds: iso(360), warrantyStatus: "estimated", recalls: [], recallCheck: "ok" } }] };

const probe = () => new Promise((resolve) => {
  let lcp = 0, cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  setTimeout(() => {
    const res = performance.getEntriesByType("resource");
    const js = res.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"));
    resolve({ lcpMs: Math.round(lcp), cls: +cls.toFixed(4), jsKB: Math.round(js.reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0) / 1024), jsFiles: js.length,
      dom: document.querySelectorAll("*").length, overflowX: document.documentElement.scrollWidth > innerWidth, docHeight: document.documentElement.scrollHeight });
  }, 3500);
});

const browser = await chromium.launch();
const report = {};
for (const w of mode === "scan" ? [] : WIDTHS) {
  for (const [name, path, seeded] of [["home", "/", false], ["dashboard", "/app?saved=rcpt-1", true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    if (seeded) await page.addInitScript((s) => localStorage.setItem("consumershield.purchases.v2", JSON.stringify(s)), seed);
    await page.goto(base + path, { waitUntil: "load" });
    const metrics = await page.evaluate(probe);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${out}/${name}-${w}.png`, fullPage: true });
    report[`${name}-${w}`] = metrics;
    await ctx.close();
  }
}
// Scanner states from the made-up sample receipt, desktop and mobile.
for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "load" });
  await page.locator("#scan").scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await page.locator("#scan").screenshot({ path: `${out}/scan-1-idle-${w}.png` });
  try {
    await page.locator('input[type="file"]').setInputFiles("bench/receipts/r07-clean-hd.png");
    await page.waitForTimeout(700);
    await page.locator("#scan").screenshot({ path: `${out}/scan-2-processing-${w}.png` });
    await page.getByLabel("Store").waitFor({ timeout: 45000 });
    await page.waitForTimeout(900);
    await page.locator("#scan").screenshot({ path: `${out}/scan-3-review-${w}.png` });
    await page.getByLabel(/I checked the merchant/).check();
    await page.getByRole("button", { name: "Check protection" }).click();
    await page.getByRole("region", { name: "Return window", exact: true }).waitFor({ timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.locator("#scan").screenshot({ path: `${out}/scan-4-results-${w}.png` });
  } catch (e) { report[`scan-${w}-error`] = String(e).slice(0, 160); }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/metrics${mode === "scan" ? "-scan" : ""}.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
