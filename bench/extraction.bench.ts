import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { extractReceipt } from "../src/lib/intel/extract";
import type { ReceiptDraft } from "../src/lib/intel/schema";

interface Label {
  id: string; variant: string; merchant: string; date: string;
  items: { name: string; quantity: number; totalCents: number }[];
  subtotalCents: number; taxCents: number; discountCents: number; totalCents: number; printedReturnDays: number | null;
}

// BENCH_CORPUS=holdout scores the independent seed set; default is the dev corpus.
const corpus = process.env.BENCH_CORPUS ?? "receipts";
const dir = path.join(__dirname, corpus);
const labels: Label[] = JSON.parse(readFileSync(path.join(dir, "labels.json"), "utf8"));

const bigrams = (s: string) => { const t = s.toLowerCase().replace(/[^a-z0-9]/g, ""); const out = new Map<string, number>(); for (let i = 0; i < t.length - 1; i++) out.set(t.slice(i, i + 2), (out.get(t.slice(i, i + 2)) ?? 0) + 1); return out; };
function dice(a: string, b: string): number {
  const x = bigrams(a), y = bigrams(b); let inter = 0, sx = 0, sy = 0;
  for (const [k, v] of x) { sx += v; inter += Math.min(v, y.get(k) ?? 0); }
  for (const v of y.values()) sy += v;
  return sx + sy === 0 ? 0 : (2 * inter) / (sx + sy);
}
const NAME_MATCH = 0.7;

function scoreOne(l: Label, d: ReceiptDraft) {
  const used = new Set<number>();
  let matched = 0, priceOnly = 0;
  for (const t of l.items) {
    const idx = d.items.findIndex((p, i) => !used.has(i) && p.quantity === t.quantity && p.totalCents === t.totalCents && dice(p.name, t.name) >= NAME_MATCH);
    if (idx >= 0) { used.add(idx); matched++; continue; }
    if (d.items.some((p) => p.totalCents === t.totalCents)) priceOnly++;
  }
  const merchant = (d.merchant ?? "").toLowerCase().replace(/[^a-z]/g, "") === l.merchant.toLowerCase().replace(/[^a-z]/g, "");
  const allCorrect = merchant && d.purchaseDate === l.date && matched === l.items.length && d.items.length === l.items.length && d.totalCents === l.totalCents && d.taxCents === l.taxCents && d.subtotalCents === l.subtotalCents && (d.discountCents ?? 0) === l.discountCents && d.printedReturnDays === l.printedReturnDays;
  const flagged = d.issues.some((i) => ["sum-mismatch", "total-mismatch", "low-confidence", "low-ocr-confidence", "missing-date", "missing-total", "no-items"].includes(i.code));
  return {
    id: l.id, variant: l.variant,
    merchant: (d.merchant ?? "").toLowerCase().replace(/[^a-z]/g, "") === l.merchant.toLowerCase().replace(/[^a-z]/g, ""),
    date: d.purchaseDate === l.date, total: d.totalCents === l.totalCents,
    tax: d.taxCents === l.taxCents, returnDays: d.printedReturnDays === l.printedReturnDays,
    itemsTruth: l.items.length, itemsPred: d.items.length, itemsMatched: matched, itemsPriceOnly: priceOnly,
    allCorrect, flagged, overall: d.confidence.overall,
  };
}

describe("extraction benchmark", () => {
  it("scores the local OCR pipeline on synthetic receipts", async () => {
    const rows: (ReturnType<typeof scoreOne> & { ms: number; failed?: string })[] = [];
    for (const l of labels) {
      const bytes = new Uint8Array(readFileSync(path.join(dir, `${l.id}.png`)));
      const t0 = performance.now();
      const res = await extractReceipt(bytes, { today: "2026-12-11" });
      const ms = Math.round(performance.now() - t0);
      if (!res.ok) { rows.push({ id: l.id, variant: l.variant, merchant: false, date: false, total: false, tax: false, returnDays: false, itemsTruth: l.items.length, itemsPred: 0, itemsMatched: 0, itemsPriceOnly: 0, allCorrect: false, flagged: true, overall: 0, ms, failed: res.code }); continue; }
      rows.push({ ...scoreOne(l, res.data.draft), ms });
    }
    const n = rows.length, pct = (k: number) => Math.round((k / n) * 1000) / 10;
    const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0);
    const truthItems = sum((r) => r.itemsTruth), predItems = sum((r) => r.itemsPred), matched = sum((r) => r.itemsMatched);
    const wrong = rows.filter((r) => !r.allCorrect);
    const lat = rows.map((r) => r.ms).sort((a, b) => a - b);
    const byVariant: Record<string, { n: number; allCorrect: number; itemRecall: number }> = {};
    for (const r of rows) {
      const v = (byVariant[r.variant] ??= { n: 0, allCorrect: 0, itemRecall: 0 });
      v.n++; v.allCorrect += r.allCorrect ? 1 : 0; v.itemRecall += r.itemsMatched / r.itemsTruth;
    }
    const summary = {
      receipts: n, generatedBy: "bench/make-receipts.mjs (synthetic, seeded)", corpus,
      merchantAccuracyPct: pct(sum((r) => +r.merchant)), dateAccuracyPct: pct(sum((r) => +r.date)), totalAccuracyPct: pct(sum((r) => +r.total)),
      taxAccuracyPct: pct(sum((r) => +r.tax)), printedReturnDaysAccuracyPct: pct(sum((r) => +r.returnDays)),
      itemRecallPct: Math.round((matched / truthItems) * 1000) / 10, itemPrecisionPct: Math.round((matched / Math.max(1, predItems)) * 1000) / 10,
      fullyCorrectReceiptsPct: pct(sum((r) => +r.allCorrect)),
      wrongReceipts: wrong.length, wrongButFlaggedForReview: wrong.filter((r) => r.flagged).length,
      correctButFlagged: rows.filter((r) => r.allCorrect && r.flagged).length,
      latencyMs: { median: lat[Math.floor(n / 2)], p90: lat[Math.floor(n * 0.9)], max: lat[n - 1] },
      byVariant: Object.fromEntries(Object.entries(byVariant).map(([k, v]) => [k, { receipts: v.n, fullyCorrect: v.allCorrect, itemRecallPct: Math.round((v.itemRecall / v.n) * 1000) / 10 }])),
    };
    writeFileSync(path.join(__dirname, corpus === "receipts" ? "results-extraction.json" : `results-extraction-${corpus}.json`), JSON.stringify({ summary, rows }, null, 1));
    console.log(JSON.stringify(summary, null, 1));
    expect(rows).toHaveLength(24);
    expect(rows.every((r) => Number.isFinite(r.ms) && r.ms >= 0)).toBe(true);
  });
});
