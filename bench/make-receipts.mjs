// Renders synthetic receipts to PNG and writes ground-truth labels. Everything here is made up.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const cents = (n) => Math.round(n * 100);
const money = (c) => (c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2);

const POOL = [
  ["DREO HTR SPC 1500W DR-HSH015", 59.99, "DR-HSH015"], ["KTL 1.7L SS", 34.99, null], ["INSTANT POT DUO 6QT IP-DUO60", 89.95, "IP-DUO60"],
  ["ROOMBA VAC RBT 694", 179.0, null], ["NINJA AIR FRYER AF101", 99.99, "AF101"], ["USB-C CBL 6FT", 12.49, null],
  ["WHT T-SHIRT 3PK", 19.99, null], ["ORG MILK 1GAL", 5.49, null], ["PEANUT BUTTER 16OZ", 3.79, null], ["SPK BT PRTBL SONY SRS-XB13", 49.99, "SRS-XB13"],
  ["CRIB MTRSS FIRM", 129.0, null], ["BLNDR 700W", 44.5, null], ["KEURIG K-MINI K-MINI", 79.99, null], ["LED LMP DESK", 24.99, null],
  ["BATT AA 24CT", 14.97, null], ["HDPHNS WRLS BT NC", 69.0, null], ["TENT 4P TRAIL", 159.0, null], ["WATER BTL 32OZ SS", 21.0, null],
];
const MERCHANTS = ["TARGET", "BEST BUY", "WALMART", "QuickMart", "Hearth & Co.", "Summit Supply", "COSTCO WHOLESALE", "DemoMart", "Apple Store", "Northline Outfitters"];
const DATES = [
  ["2026-11-14", (y, m, d) => `${m}/${d}/${y}`], ["2026-10-03", (y, m, d) => `${y}-${m}-${d}`], ["2026-12-02", (y) => `Dec 2, ${y}`],
  ["2026-09-21", (y, m, d) => `${m}/${d}/${String(y).slice(2)}`], ["2026-08-30", (y, m, d) => `${d} Aug ${y}`], ["2026-12-09", (y, m, d) => `${m}/${d}/${y}`],
];
const VARIANTS = [
  { id: "clean-hd", scale: 2, filter: "none", rotate: 0, color: "#111" },
  { id: "clean", scale: 1, filter: "none", rotate: 0, color: "#111" },
  { id: "soft-blur", scale: 1, filter: "blur(0.7px)", rotate: 0, color: "#222" },
  { id: "rotated", scale: 1.5, filter: "none", rotate: 2, color: "#111" },
  { id: "low-contrast", scale: 1.5, filter: "contrast(0.6) brightness(1.15)", rotate: 0, color: "#555" },
  { id: "heavy-blur", scale: 1, filter: "blur(1.4px)", rotate: 0, color: "#222" },
];
// Defaults reproduce the committed dev corpus. RECEIPT_SEED / RECEIPT_OUT make an independent held-out set.
const SEED = Number(process.env.RECEIPT_SEED ?? 7);
const OUT = process.env.RECEIPT_OUT ?? path.join(here, "receipts");
const SHIFT = SEED === 7 ? 0 : SEED % 7;
let seed = SEED;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (xs, n) => { const a = [...xs]; const out = []; while (out.length < n) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return out; };

const specs = [];
for (let i = 0; i < 24; i++) {
  const v = VARIANTS[i % VARIANTS.length];
  const [iso, fmt] = DATES[(i + SHIFT) % DATES.length];
  const [y, m, d] = iso.split("-");
  const n = 2 + (i % 3);
  const items = pick(POOL, n).map(([name, price, model]) => {
    const qty = rnd() < 0.2 ? 2 : 1;
    return { name, quantity: qty, totalCents: cents(price) * qty, unitCents: cents(price), model };
  });
  const hasDiscount = i % 4 === 1;
  const discount = hasDiscount ? cents(5) : 0;
  const subtotal = items.reduce((a, it) => a + it.totalCents, 0);
  const tax = Math.round((subtotal - discount) * 0.07);
  const total = subtotal - discount + tax;
  specs.push({ id: `r${String(i + 1).padStart(2, "0")}-${v.id}`, variant: v.id, merchant: MERCHANTS[(i + SHIFT) % MERCHANTS.length], date: iso, dateText: fmt(y, m, d),
    items, subtotalCents: subtotal, discountCents: discount, taxCents: tax, totalCents: total, printedReturnDays: i % 3 === 0 ? 30 : null });
}

const row = (l, r, bold) => `<div style="display:flex;justify-content:space-between;gap:12px;${bold ? "font-weight:bold;" : ""}"><span>${l}</span><span>${r}</span></div>`;
function html(s, v) {
  const lines = s.items.map((it) => it.quantity > 1 ? row(`${it.name}`, money(it.totalCents)) + `<div style="padding-left:10px;font-size:13px">${it.quantity} @ ${money(it.unitCents)}</div>` : row(it.name, money(it.totalCents))).join("");
  return `<html><body style="margin:0;background:#fff"><div style="width:360px;padding:18px;font:15px 'Courier New',monospace;color:${v.color};transform:rotate(${v.rotate}deg);filter:${v.filter};transform-origin:50% 50%">
<div style="text-align:center;font-weight:bold;font-size:20px;letter-spacing:1px">${s.merchant}</div>
<div style="text-align:center;font-size:13px">123 Market St  Store #${1000 + Math.floor(rnd() * 8999)}</div>
<div style="text-align:center;font-size:13px">${s.dateText}  ${10 + Math.floor(rnd() * 10)}:${String(10 + Math.floor(rnd() * 49))}</div>
<div style="border-top:1px dashed #777;margin:8px 0"></div>${lines}
${s.discountCents ? row("COUPON DISCOUNT", "-" + money(s.discountCents)) : ""}
<div style="border-top:1px dashed #777;margin:8px 0"></div>
${row("SUBTOTAL", money(s.subtotalCents))}${row("TAX 7%", money(s.taxCents))}${row("TOTAL", money(s.totalCents), true)}
<div style="border-top:1px dashed #777;margin:8px 0"></div>
<div style="font-size:13px">VISA ****1234</div><div style="font-size:13px">${s.printedReturnDays ? `Returns accepted within ${s.printedReturnDays} days with receipt.` : "Thank you for shopping"}</div></div></body></html>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const s of specs) {
  const v = VARIANTS.find((x) => x.id === s.variant);
  const page = await browser.newPage({ viewport: { width: 420, height: 130 + s.items.length * 40 + 260 }, deviceScaleFactor: v.scale });
  await page.setContent(html(s, v));
  await page.screenshot({ path: path.join(OUT, `${s.id}.png`) });
  await page.close();
}
await browser.close();
writeFileSync(path.join(OUT, "labels.json"), JSON.stringify(specs, null, 1));
console.log(`wrote ${specs.length} receipts`);
