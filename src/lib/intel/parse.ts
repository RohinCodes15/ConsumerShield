import { parseCents } from "./money";
import { repairItemName } from "./normalize";
import type { ReceiptItem } from "./schema";

export interface ParsedReceipt {
  merchant: string | null;
  merchantConfidence: number;
  purchaseDate: string | null;
  dateConfidence: number;
  dateAmbiguous: boolean;
  items: ReceiptItem[];
  subtotalCents: number | null;
  taxCents: number | null;
  discountCents: number | null;
  totalCents: number | null;
  printedReturnDays: number | null;
}

const KNOWN_MERCHANTS = [
  "Target", "Walmart", "Best Buy", "Costco", "Amazon", "Home Depot", "Lowe's", "Apple", "Kroger", "Walgreens",
  "CVS", "Staples", "Macy's", "Kohl's", "IKEA", "Trader Joe's", "Whole Foods", "Safeway", "Publix", "Dick's Sporting Goods",
] as const;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const PRICE_AT_END = /(-?\$?\s?\d{1,6}[.,]\d{2}-?|\(\$?\d{1,6}\.\d{2}\))\s*[A-Za-z]?\s*$/;
const TOTAL_WORDS = /^(sub\s?-?total|total|tax|sales tax|balance|amount due|amt due|grand total|total due)\b/i;
const PAYMENT_WORDS = /\b(visa|mastercard|master card|amex|discover|debit|credit|cash|change|tendered|card #|auth|approval|aid:|ref #|thank you)\b/i;
const DISCOUNT_WORDS = /\b(discount|savings|coupon|promo|you saved|member price|off)\b/i;
const NOT_ITEM_WORDS = /\b(store|cashier|register|terminal|order|trans|transaction|phone|tel|www\.|\.com|receipt|survey|returns?|exchange|policy|items? sold)\b/i;

function isValidDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const fullYear = (yy: number) => (yy < 100 ? 2000 + yy : yy);

export function parseDate(text: string): { date: string; confidence: number; ambiguous: boolean } | null {
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m && isValidDate(+m[1], +m[2], +m[3])) return { date: iso(+m[1], +m[2], +m[3]), confidence: 0.95, ambiguous: false };

  m = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
  if (m) {
    const a = +m[1], b = +m[2], y = fullYear(+m[3]);
    // US order first; if it can only be day-first, accept that.
    if (a <= 12 && b <= 12 && isValidDate(y, a, b)) return { date: iso(y, a, b), confidence: a === b ? 0.9 : 0.7, ambiguous: a !== b };
    if (a <= 12 && isValidDate(y, a, b)) return { date: iso(y, a, b), confidence: 0.9, ambiguous: false };
    if (b <= 12 && isValidDate(y, b, a)) return { date: iso(y, b, a), confidence: 0.85, ambiguous: false };
  }

  m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i);
  if (m && isValidDate(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2])) {
    return { date: iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]), confidence: 0.9, ambiguous: false };
  }
  m = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})\b/i);
  if (m && isValidDate(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1])) {
    return { date: iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]), confidence: 0.9, ambiguous: false };
  }
  return null;
}

function findMerchant(lines: string[]): { name: string | null; confidence: number } {
  const head = lines.slice(0, 8);
  for (const line of head) {
    const hit = KNOWN_MERCHANTS.find((k) => line.toLowerCase().includes(k.toLowerCase()));
    if (hit) return { name: line.toLowerCase() === hit.toLowerCase() ? hit : line.trim().slice(0, 80), confidence: 0.95 };
  }
  for (const line of head) {
    const cleaned = line.replace(/[^A-Za-z0-9&'.\- ]/g, "").trim();
    const letters = cleaned.replace(/[^A-Za-z]/g, "").length;
    if (letters >= 3 && cleaned.length <= 40 && !PRICE_AT_END.test(line) && !parseDate(line) && !NOT_ITEM_WORDS.test(line) && !/^\d/.test(cleaned)) {
      return { name: cleaned.replace(/\s+/g, " "), confidence: 0.55 };
    }
  }
  return { name: null, confidence: 0 };
}

const MODEL_TOKEN = /\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,19}\b/;

/** A model number needs letters and digits, 4-20 chars, and is not a price or a size like 1500W / 1.7L. */
export function extractModel(name: string): string | undefined {
  for (const token of name.toUpperCase().split(/\s+/)) {
    if (/^\d+(\.\d+)?(W|L|OZ|LB|IN|GB|TB|MM|CM|V|MAH|PK|CT|QT|GAL|FT|HZ|K)$/.test(token)) continue;
    if (/^\d+X\d+$/.test(token)) continue;
    if (MODEL_TOKEN.test(token) && token.length >= 4) return token;
  }
  return undefined;
}

function parseItemLine(line: string): ReceiptItem | null {
  const priceMatch = line.match(PRICE_AT_END);
  if (!priceMatch || priceMatch.index === undefined) return null;
  const totalCents = parseCents(priceMatch[1]);
  if (totalCents === null) return null;
  let rest = line.slice(0, priceMatch.index).trim();

  let quantity = 1;
  let unitCents: number | undefined;
  const qtyAt = rest.match(/^(\d{1,3})\s*(?:@|x)\s*\$?(\d{1,5}[.,]\d{2})\s*(.*)$/i) ?? rest.match(/^(.*?)\s+(\d{1,3})\s*@\s*\$?(\d{1,5}[.,]\d{2})$/i);
  if (qtyAt) {
    if (/^\d/.test(qtyAt[1]) && qtyAt.length === 4) { quantity = +qtyAt[1]; unitCents = parseCents(qtyAt[2]) ?? undefined; rest = qtyAt[3] || rest; }
    else { quantity = +qtyAt[2]; unitCents = parseCents(qtyAt[3]) ?? undefined; rest = qtyAt[1]; }
  } else {
    const lead = rest.match(/^(\d{1,2})\s+(?=[A-Za-z])/);
    if (lead && totalCents > 0) { quantity = +lead[1]; rest = rest.slice(lead[0].length); }
  }

  let upc: string | undefined;
  const upcMatch = rest.match(/\b(\d{12,14})\b/);
  if (upcMatch) { upc = upcMatch[1]; rest = rest.replace(upcMatch[0], " "); }
  rest = rest.replace(/^\d{5,11}\s+/, "").replace(/\s+/g, " ").replace(/[*#]+/g, " ").trim();

  if (rest.replace(/[^A-Za-z]/g, "").length < 2) return null;
  if (rest.length > 120) rest = rest.slice(0, 120);
  rest = repairItemName(rest);
  const model = extractModel(rest);
  return { name: rest, quantity, totalCents, ...(unitCents !== undefined ? { unitCents } : {}), ...(upc ? { upc } : {}), ...(model ? { model } : {}) };
}

export function parseReceiptText(text: string): ParsedReceipt {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length > 0).slice(0, 200);
  const merchant = findMerchant(lines);

  let date: ReturnType<typeof parseDate> = null;
  for (const l of lines) { date = parseDate(l); if (date) break; }

  let subtotal: number | null = null, tax: number | null = null, total: number | null = null, discount: number | null = null;
  const items: ReceiptItem[] = [];

  for (const line of lines) {
    const price = line.match(PRICE_AT_END);
    const amount = price ? parseCents(price[1]) : null;

    if (TOTAL_WORDS.test(line) && amount !== null) {
      if (/^sub/i.test(line)) subtotal = amount;
      else if (/tax/i.test(line)) tax = (tax ?? 0) + Math.abs(amount);
      else total = amount;
      continue;
    }
    if (amount !== null && DISCOUNT_WORDS.test(line)) { discount = (discount ?? 0) + Math.abs(amount); continue; }
    if (PAYMENT_WORDS.test(line) || NOT_ITEM_WORDS.test(line)) continue;
    if (amount !== null && amount < 0) { discount = (discount ?? 0) + Math.abs(amount); continue; }

    const unitLine = line.match(/^(\d{1,3})\s*(?:@|x|e|6)\s*\$?(\d{1,5}[.,]\d{2})$/);
    if (unitLine && items.length) {
      const last = items[items.length - 1];
      const unit = parseCents(unitLine[2]);
      if (unit !== null && +unitLine[1] * unit === last.totalCents) items[items.length - 1] = { ...last, quantity: +unitLine[1], unitCents: unit };
      continue;
    }
    const item = parseItemLine(line);
    if (item && !parseDate(line)) items.push(item);
  }

  const returnMatch = text.match(/\breturns?\b[^.\n]{0,40}?\bwithin\s+(\d{1,3})\s+days?\b/i);
  const printedReturnDays = returnMatch ? Math.min(365, +returnMatch[1]) : null;

  return {
    merchant: merchant.name, merchantConfidence: merchant.confidence,
    purchaseDate: date?.date ?? null, dateConfidence: date?.confidence ?? 0, dateAmbiguous: date?.ambiguous ?? false,
    items, subtotalCents: subtotal, taxCents: tax, discountCents: discount, totalCents: total, printedReturnDays,
  };
}
