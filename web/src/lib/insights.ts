// Patterns across many receipts: what you buy regularly, when you'll need it again,
// where it's cheapest, how often you visit places, and where the money goes.

import { CATEGORIES, type Category } from "./categories";
import { addDays, daysBetween } from "./dates";
import { spent, type Purchase } from "./purchases";
import { keywords } from "./recalls";

/** Groups the same product across receipts: "WHOLE MILK 1 GAL" and "Whole Milk" are one item. */
export function itemKey(name: string): string {
  const words = keywords(name);
  return words.length > 0 ? words.join(" ") : name.trim().toLowerCase();
}

/** Same store across receipts, ignoring case, punctuation and store numbers. */
export function storeKey(merchant: string): string {
  return merchant.toLowerCase().replace(/#?\s*\d+/g, "").replace(/[^a-z&]+/g, " ").trim();
}

function averageGap(dates: string[]): number | null {
  const unique = [...new Set(dates)].sort();
  if (unique.length < 2) return null;
  return daysBetween(unique[0], unique[unique.length - 1]) / (unique.length - 1);
}

export interface RestockItem {
  key: string;
  name: string;
  timesBought: number;
  /** Days between purchases, on average. */
  everyDays: number;
  lastBought: string;
  nextDue: string;
  /** Negative when overdue. */
  daysUntil: number;
  usualStore: string;
  lastPrice: number | null;
  /** Lowest price seen and where, when it's lower than the usual store's last price. */
  cheaper: { store: string; price: number } | null;
}

/** Items you buy again and again, with when you'll likely need each one next. Soonest first. */
export function restockList(purchases: Purchase[], today: string): RestockItem[] {
  const groups = new Map<string, { name: string; date: string; store: string; price: number | null }[]>();
  for (const p of purchases) {
    if (!CATEGORIES[p.category].restock) continue;
    for (const i of p.items) {
      const key = itemKey(i.name);
      if (!key) continue;
      const list = groups.get(key) ?? [];
      list.push({ name: i.name, date: p.purchasedOn, store: p.merchant, price: i.price });
      groups.set(key, list);
    }
  }

  const out: RestockItem[] = [];
  for (const [key, seen] of groups) {
    const gap = averageGap(seen.map((s) => s.date));
    if (gap === null || gap < 1) continue;
    seen.sort((a, b) => a.date.localeCompare(b.date));
    const last = seen[seen.length - 1];
    const everyDays = Math.max(1, Math.round(gap));
    const nextDue = addDays(last.date, everyDays);

    const storeCounts = new Map<string, number>();
    for (const s of seen) storeCounts.set(s.store, (storeCounts.get(s.store) ?? 0) + 1);
    const usualStore = [...storeCounts].sort((a, b) => b[1] - a[1])[0][0];

    const priced = seen.filter((s) => s.price !== null) as { store: string; price: number }[];
    const lowest = priced.sort((a, b) => a.price - b.price)[0];
    const usualLast = [...seen].reverse().find((s) => s.store === usualStore && s.price !== null)?.price ?? null;
    const cheaper = lowest && usualLast !== null && lowest.store !== usualStore && lowest.price < usualLast - 0.01
      ? { store: lowest.store, price: lowest.price } : null;

    out.push({
      key, name: last.name, timesBought: new Set(seen.map((s) => s.date)).size, everyDays,
      lastBought: last.date, nextDue, daysUntil: daysBetween(today, nextDue),
      usualStore, lastPrice: last.price, cheaper,
    });
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil);
}

export interface StoreHabit {
  store: string;
  category: Category;
  visits: number;
  everyDays: number | null;
  lastVisit: string;
  nextVisit: string | null;
  averageSpend: number;
  /** Items on at least half your visits: your usual order or usual basket. */
  usual: string[];
}

/** How often you go to each place, what you usually get, and when you'll likely be back. */
export function storeHabits(purchases: Purchase[]): StoreHabit[] {
  const groups = new Map<string, Purchase[]>();
  for (const p of purchases) {
    const key = storeKey(p.merchant);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const out: StoreHabit[] = [];
  for (const visits of groups.values()) {
    visits.sort((a, b) => a.purchasedOn.localeCompare(b.purchasedOn));
    const last = visits[visits.length - 1];
    const gap = averageGap(visits.map((v) => v.purchasedOn));
    const everyDays = gap === null ? null : Math.max(1, Math.round(gap));

    const counts = new Map<string, { name: string; n: number }>();
    for (const v of visits) {
      for (const key of new Set(v.items.map((i) => itemKey(i.name)))) {
        const name = v.items.find((i) => itemKey(i.name) === key)?.name ?? key;
        counts.set(key, { name, n: (counts.get(key)?.n ?? 0) + 1 });
      }
    }
    const usual = visits.length < 2 ? [] : [...counts.values()].filter((c) => c.n >= visits.length / 2).sort((a, b) => b.n - a.n).map((c) => c.name);

    out.push({
      store: last.merchant, category: last.category, visits: visits.length, everyDays, lastVisit: last.purchasedOn,
      nextVisit: everyDays === null ? null : addDays(last.purchasedOn, everyDays),
      averageSpend: visits.reduce((s, v) => s + spent(v), 0) / visits.length,
      usual,
    });
  }
  return out.sort((a, b) => b.visits - a.visits || b.lastVisit.localeCompare(a.lastVisit));
}

// Dental cleanings and checkups are usually every six months; eye exams every year.
const CHECKUP_RULES: [RegExp, number, string][] = [
  [/\b(dental|dentist|dds|dmd|prophylaxis|cleaning|orthodont)/i, 182, "dental checkup"],
  [/\b(optometr|eye exam|vision)/i, 365, "eye exam"],
  [/\b(physical|annual|wellness|pediatric)/i, 365, "checkup"],
];

export interface Checkup {
  provider: string;
  kind: string;
  lastVisit: string;
  nextDue: string;
  daysUntil: number;
}

/** When your next dental cleaning, eye exam or checkup is due, from past medical receipts. */
export function upcomingCheckups(purchases: Purchase[], today: string): Checkup[] {
  const latest = new Map<string, Purchase>();
  for (const p of purchases) {
    if (p.category !== "medical") continue;
    const key = storeKey(p.merchant);
    const prev = latest.get(key);
    if (!prev || p.purchasedOn > prev.purchasedOn) latest.set(key, p);
  }
  const out: Checkup[] = [];
  for (const p of latest.values()) {
    const text = `${p.merchant} ${p.items.map((i) => i.name).join(" ")}`;
    const rule = CHECKUP_RULES.find(([re]) => re.test(text));
    if (!rule) continue;
    const nextDue = addDays(p.purchasedOn, rule[1]);
    out.push({ provider: p.merchant, kind: rule[2], lastVisit: p.purchasedOn, nextDue, daysUntil: daysBetween(today, nextDue) });
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil);
}

export interface FuelStats {
  fillUps: number;
  averageGallons: number;
  averagePricePerGallon: number | null;
  averageCost: number;
  everyDays: number | null;
  lastPricePerGallon: number | null;
}

export function fuelStats(purchases: Purchase[]): FuelStats | null {
  const fills = purchases.filter((p) => p.category === "fuel").sort((a, b) => a.purchasedOn.localeCompare(b.purchasedOn));
  if (fills.length === 0) return null;
  const withGallons = fills.filter((f) => f.fuel?.gallons);
  const prices = fills.map((f) => f.fuel?.pricePerGallon).filter((v): v is number => typeof v === "number");
  const gap = averageGap(fills.map((f) => f.purchasedOn));
  return {
    fillUps: fills.length,
    averageGallons: withGallons.length ? withGallons.reduce((s, f) => s + (f.fuel?.gallons ?? 0), 0) / withGallons.length : 0,
    averagePricePerGallon: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null,
    averageCost: fills.reduce((s, f) => s + spent(f), 0) / fills.length,
    everyDays: gap === null ? null : Math.round(gap),
    lastPricePerGallon: prices.length ? prices[prices.length - 1] : null,
  };
}

export interface MonthTotal {
  month: string; // YYYY-MM
  total: number;
}

/** Spending per month for the last `months` months, oldest first. Empty months count as 0. */
export function monthlyTotals(purchases: Purchase[], today: string, months = 6): MonthTotal[] {
  const [y, m] = today.split("-").map(Number);
  const out: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({ month: key, total: 0 });
  }
  for (const p of purchases) {
    const row = out.find((r) => r.month === p.purchasedOn.slice(0, 7));
    if (row) row.total += spent(p);
  }
  return out;
}

export interface CategoryTotal {
  category: Category;
  total: number;
  receipts: number;
}

/** Spending by category between two dates (inclusive), largest first. */
export function categoryTotals(purchases: Purchase[], from: string, to: string): CategoryTotal[] {
  const map = new Map<Category, CategoryTotal>();
  for (const p of purchases) {
    if (p.purchasedOn < from || p.purchasedOn > to) continue;
    const row = map.get(p.category) ?? { category: p.category, total: 0, receipts: 0 };
    row.total += spent(p);
    row.receipts += 1;
    map.set(p.category, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export function startOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

export function startOfYear(today: string): string {
  return `${today.slice(0, 4)}-01-01`;
}
