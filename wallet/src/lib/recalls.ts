// Checks item names against official U.S. recall lists:
//   CPSC (household products): https://www.saferproducts.gov/RestWebServices
//   FDA (food):                https://open.fda.gov/apis/food/enforcement/
// Only the item name is sent. Nothing else from the receipt leaves the device.

export interface RecallMatch {
  id: string;
  source: "CPSC" | "FDA";
  title: string;
  hazard: string;
  remedy: string;
  date: string; // YYYY-MM-DD
  url: string;
  /** The official recall number, to look it up or quote it to a store. */
  reference: string;
}

export type CheckResult = { status: "ok"; matches: RecallMatch[] } | { status: "error" };

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "pack", "pk", "ct", "count", "oz", "lb", "lbs", "gal", "gallon", "qt", "pt", "ml",
  "ltr", "liter", "each", "ea", "pcs", "piece", "pieces", "new", "large", "small", "medium", "size", "value",
  "family", "fresh", "assorted", "item", "items", "set",
]);

/** The words worth searching for: "WHOLE MILK 1 GAL" becomes ["whole", "milk"]. */
export function keywords(name: string): string[] {
  const words = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/\d/.test(w));
  return [...new Set(words)].slice(0, 4);
}

/** True when every keyword appears in the text, as a word start (so "pin" doesn't match "spinach"). */
export function mentionsAll(text: string, words: string[]): boolean {
  const t = text.toLowerCase();
  return words.every((w) => new RegExp(`\\b${w.replace(/s$/, "")}`).test(t));
}

const YEARS_BACK = 2;

function since(today: string, years: number): string {
  const [y, m, d] = today.split("-");
  return `${Number(y) - years}-${m}-${d}`;
}

interface CpscRecall {
  RecallID: number;
  RecallNumber: string;
  RecallDate: string;
  Title: string;
  URL: string;
  Products?: { Name?: string; Model?: string }[];
  Hazards?: { Name?: string }[];
  Remedies?: { Name?: string }[];
}

async function searchCpsc(words: string[], today: string, signal?: AbortSignal): Promise<RecallMatch[]> {
  // CPSC matches the product name as a phrase, so search the two most specific words and filter after.
  const query = words.slice(-2).join(" ");
  const url = `https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductName=${encodeURIComponent(query)}&RecallDateStart=${since(today, YEARS_BACK)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`CPSC ${res.status}`);
  const data = (await res.json()) as CpscRecall[];
  return data
    .filter((r) => mentionsAll(`${r.Title} ${(r.Products ?? []).map((p) => `${p.Name} ${p.Model}`).join(" ")}`, words))
    .map((r) => ({
      id: `cpsc-${r.RecallID}`,
      source: "CPSC" as const,
      title: r.Title,
      hazard: shorten(r.Hazards?.[0]?.Name ?? "See the official notice.", 220),
      remedy: shorten(r.Remedies?.[0]?.Name ?? "Follow the steps in the official notice.", 320),
      date: r.RecallDate.slice(0, 10),
      url: r.URL,
      reference: `CPSC recall ${r.RecallNumber}`,
    }));
}

interface FdaRecall {
  recall_number: string;
  product_description: string;
  reason_for_recall: string;
  recalling_firm: string;
  report_date: string; // YYYYMMDD
  classification: string;
}

/** Cuts long text at a word boundary. */
export function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, clean.lastIndexOf(" ", max))}…`;
}

/** "Great Value Organic Blueberries, Net Wt 10 OZ. Ingredients: ..." becomes "Great Value Organic Blueberries". */
export function productName(description: string): string {
  return description.replace(/^[\s\-–—*•]+/, "").split(/net\s*wt|ingredients|contains|upc|[.;,:(]/i)[0].trim();
}

async function searchFda(words: string[], today: string, signal?: AbortSignal): Promise<RecallMatch[]> {
  const from = since(today, YEARS_BACK).replace(/-/g, "");
  const to = today.replace(/-/g, "");
  const terms = words.map((w) => `product_description:${w}`).join("+AND+");
  const url = `https://api.fda.gov/food/enforcement.json?search=${terms}+AND+status:Ongoing+AND+report_date:[${from}+TO+${to}]&limit=50&sort=report_date:desc`;
  const res = await fetch(url, { signal });
  if (res.status === 404) return []; // openFDA answers 404 when nothing matches
  if (!res.ok) throw new Error(`FDA ${res.status}`);
  const data = (await res.json()) as { results: FdaRecall[] };
  // The description goes on to list sizes and ingredients, so only trust the product name at the start.
  return data.results
    .filter((r) => mentionsAll(productName(r.product_description), words))
    .map((r) => ({
      id: `fda-${r.recall_number}`,
      source: "FDA" as const,
      title: `${productName(r.product_description).slice(0, 100)} (${r.recalling_firm})`,
      hazard: shorten(r.reason_for_recall, 220),
      remedy: "Don't eat it. Throw it away or return it to the store for a refund.",
      date: `${r.report_date.slice(0, 4)}-${r.report_date.slice(4, 6)}-${r.report_date.slice(6, 8)}`,
      url: "https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts",
      reference: `FDA recall ${r.recall_number}`,
    }));
}

// Common food words. Food is only checked against FDA food recalls: the CPSC covers products, not food,
// so "eggs" must never match a toy sold inside a plastic egg.
const FOOD = /\b(milk|eggs?|bread|bagels?|butter|cheese|yogh?urt|cream|banana|apple|berr(y|ies)|blueberr|strawberr|grape|orange|lemon|lime|avocado|tomato|potato|onion|garlic|lettuce|spinach|kale|salad|carrot|pepper|cucumber|broccoli|fruit|veg|beef|chicken|pork|turkey|ham|bacon|sausage|salmon|tuna|fish|shrimp|meat|rice|pasta|noodle|flour|sugar|cereal|oats?|granola|cracker|chips|cookie|snack|candy|chocolate|nut|peanut|almond|juice|soda|water|coffee|tea|wine|beer|sauce|soup|beans|tortilla|pizza|knots|sandwich|burger|fries|frozen|organic|baby food|formula|honey|jam|spice|seasoning|oil|vinegar)/i;

export const isFood = (name: string) => FOOD.test(name);

/** Checks one item: food against FDA food recalls, everything else against CPSC and FDA. Newest first, at most three. */
export async function checkItem(name: string, today: string, signal?: AbortSignal): Promise<CheckResult> {
  const words = keywords(name);
  if (words.length === 0) return { status: "ok", matches: [] };
  try {
    const [cpsc, fda] = await Promise.all([isFood(name) ? Promise.resolve([]) : searchCpsc(words, today, signal), searchFda(words, today, signal)]);
    const seen = new Set<string>();
    const matches = [...cpsc, ...fda]
      .filter((m) => !seen.has(m.title) && seen.add(m.title))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    return { status: "ok", matches };
  } catch {
    return { status: "error" };
  }
}
