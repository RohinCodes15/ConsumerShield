// Renders the sample receipts in scripts/samples/*.html to public/samples/*.png.
// Run with `node scripts/make-samples.mjs` after editing a sample.
import { chromium } from "@playwright/test";
import { readdirSync } from "node:fs";

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const file of readdirSync("scripts/samples").filter((f) => f.endsWith(".html"))) {
  await page.goto(`file://${process.cwd()}/scripts/samples/${file}`);
  await page.locator("#r").screenshot({ path: `public/samples/${file.replace(".html", ".png")}` });
  console.log("rendered", file);
}
await browser.close();
