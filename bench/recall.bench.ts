import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import { extractModel } from "../src/lib/intel/parse";
import { lookupRecalls, mapCpsc, clearRecallCache } from "../src/lib/intel/recalls";

// Live CPSC data. Positives are built FROM the notices they must find, so recall here is an upper bound
// on real receipts (circular by construction); the negatives are the more informative half.
const FEED = "https://www.saferproducts.gov/RestWebServices/Recall?format=json&RecallDateStart=2025-01-01";
const POSITIVES = 40;

// Space requests out: the public API throttles bursts, and a throttled run measures the API rather than the matcher.
let last = 0;
const throttledFetch: typeof fetch = async (input, init) => {
  const wait = Math.max(0, last + 400 - Date.now());
  if (wait) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  return fetch(input, init);
};
const DEPS = { fetchImpl: throttledFetch };

// Point-of-sale style truncation: words over 6 letters are cut to 5.
const abbreviate = (s: string) => s.split(/\s+/).map((w) => (w.length > 6 ? w.slice(0, 5) : w)).join(" ").toUpperCase();
const NEGATIVES = [
  "ORG MILK 1GAL", "PEANUT BUTTER 16OZ", "WHT T-SHIRT 3PK", "USB-C CBL 6FT", "BATT AA 24CT", "LED LMP DESK", "WATER BTL 32OZ SS", "TENT 4P TRAIL",
  "SPK BT PRTBL SONY SRS-XB13", "HDPHNS WRLS BT NC", "KTL 1.7L SS", "BLNDR 700W", "NINJA AIR FRYER AF101", "ROOMBA VAC RBT 694", "INSTANT POT DUO 6QT IP-DUO60",
"CRIB MTRSS FIRM", "KEURIG K-MINI K-MINI", "NOTEBOOK SPIRAL 5PK", "DISH SOAP 24OZ", "COTTON SOCKS 6PR", "PHONE CHARGER 20W",
];

// A real recalled model (DREO DR-HSH015, CPSC notice) that must come back "listed" when its model number is on the receipt.
const KNOWN_RECALLED = "DREO HTR SPC 1500W DR-HSH015";

describe("recall matching benchmark", () => {
  it("measures recall on notice-derived positives and false positives on everyday items", async () => {
    clearRecallCache();
    const feed = mapCpsc(await (await fetch(FEED)).json());
    // Brand = the words before "Recalls" in the title, which is how consumers know a product. Notices without that form are skipped.
    const brandOf = (t: string) => { const b = t.split(/\s+Recalls?\s+/i)[0]; return b !== t && b.split(/\s+/).length <= 4 ? b : null; };
    const usable = feed.filter((n) => n.productNames[0] && brandOf(n.title) && n.productNames[0].split(/\s+/).length >= 2).slice(0, POSITIVES);

    const pos = { n: 0, foundFull: 0, foundAbbrev: 0, listedAny: 0, unavailable: 0 };
    for (const n of usable) {
      const full = `${brandOf(n.title)} ${n.productNames[0]}`.slice(0, 80);
      for (const [variant, name] of [["full", full], ["abbrev", abbreviate(full)]] as const) {
        const r = await lookupRecalls({ name, quantity: 1, totalCents: 1000, ...(extractModel(name) ? { model: extractModel(name) } : {}) }, DEPS);
        if (r.status !== "ok") { pos.unavailable++; continue; }
        const hit = r.matches.find((m) => m.notice.id === n.id);
        if (variant === "full" && hit) pos.foundFull++;
        if (variant === "abbrev" && hit) pos.foundAbbrev++;
        if (r.matches.some((m) => m.level === "listed")) pos.listedAny++;
      }
      pos.n++;
    }

    const neg = { n: 0, withAnyMatch: 0, withListed: 0, unavailable: 0, matchesShown: 0 };
    const negDetail: { name: string; level: string; title: string }[] = [];
    for (const name of NEGATIVES) {
      const r = await lookupRecalls({ name, quantity: 1, totalCents: 1000, ...(extractModel(name) ? { model: extractModel(name) } : {}) }, DEPS);
      if (r.status !== "ok") { neg.unavailable++; continue; }
      neg.n++; neg.matchesShown += r.matches.length;
      if (r.matches.length) neg.withAnyMatch++;
      if (r.matches.some((m) => m.level === "listed")) neg.withListed++;
      for (const m of r.matches) negDetail.push({ name, level: m.level, title: m.notice.title.slice(0, 90) });
    }

    const known = await lookupRecalls({ name: KNOWN_RECALLED, quantity: 1, totalCents: 5999, model: extractModel(KNOWN_RECALLED) }, DEPS);
    const knownListed = known.status === "ok" && known.matches[0]?.level === "listed";
    const summary = {
      knownRecalledModelListed: knownListed,
      retrievedAt: new Date().toISOString().slice(0, 10), feedNotices: feed.length, positives: pos.n,
      recallAt3FullNamePct: Math.round((pos.foundFull / Math.max(1, pos.n)) * 1000) / 10,
      recallAt3AbbreviatedPct: Math.round((pos.foundAbbrev / Math.max(1, pos.n)) * 1000) / 10,
      positiveLookupsListed: pos.listedAny, positiveLookupsUnavailable: pos.unavailable,
      negatives: neg.n, negativesWithAnyMatch: neg.withAnyMatch, negativesFalselyListed: neg.withListed, negativeLookupsUnavailable: neg.unavailable,
    };
    writeFileSync(path.join(__dirname, "results-recall.json"), JSON.stringify({ summary, negDetail }, null, 1));
    console.log(JSON.stringify(summary, null, 1));
  });
});
