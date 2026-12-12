import { guessCategory, type Category } from "./categories";

// Turns the text read from a receipt into a store, a date and a list of items.
// Card numbers and other payment details are removed first, so they are never shown or saved.

export interface ReceiptItem {
  name: string;
  price: number | null;
}

export interface ParsedReceipt {
  merchant: string;
  date: string | null;
  items: ReceiptItem[];
  total: number | null;
  /** How many lines were dropped because they held card or payment details. */
  removedLines: number;
  /** Return window printed on the receipt, if any ("returns within 30 days"). */
  returnDays: number | null;
  category: Category;
  /** Gas receipts: gallons pumped and the price per gallon. */
  fuel: { gallons: number; pricePerGallon: number | null } | null;
  /** Medical and dental receipts: what insurance paid. */
  insurancePaid: number | null;
}

// A line is payment detail if it names a card or payment step, or holds a card-like number.
const PAYMENT_WORDS =
  /\b(visa|master\s?card|mastercard|amex|american express|discover|debit|credit|card|acct|account|auth|approval|approved|appr|aid|tvr|tsi|iad|arqc|chip|contactless|tap|swipe|swiped|entry|emv|pin|verified|tender|ref\s?#|trans(action)?\s?(id|#)|seq|terminal|merchant\s?id|mid|tid)\b/i;
// 12+ digits, allowing spaces or dashes between them (a full or partial card number).
const LONG_NUMBER = /(?:\d[ -]?){12,19}/;
// Masked numbers like ************1234, XXXX-1234, ••••1234.
const MASKED_NUMBER = /[*xX#•·]{4,}[\s-]*\d{2,4}/;

// A product barcode (UPC/EAN) printed before the item name: 12 or 13 digits, then words.
const LEADING_BARCODE = /^\s*\d{12,13}\s+(?=[A-Za-z])/;

// What the reader makes of a printed "************1234": a run of x, k, h or * ending in four digits.
const MASKED_AS_READ = /[*xXkKhH#•·]{6,}\S{0,4}\d{4}/;

export function isPaymentLine(line: string): boolean {
  const rest = line.replace(LEADING_BARCODE, "");
  return PAYMENT_WORDS.test(rest) || LONG_NUMBER.test(rest) || MASKED_NUMBER.test(rest) || MASKED_AS_READ.test(rest);
}

/** Replaces anything that looks like a card number inside free text. */
export function scrubCardNumbers(text: string): string {
  return text.replace(new RegExp(LONG_NUMBER.source, "g"), "[removed]").replace(new RegExp(MASKED_NUMBER.source, "g"), "[removed]");
}

const PRICE_AT_END = /(-?\$?\s?\d{1,5}[.,]\s?\d{2})\s*-?\s*[A-Z]{0,2}\s*$/;
const NOT_AN_ITEM =
  /\b(sub\s?-?total|total|tax|change|cash|balance|due|amount|payment|paid|savings|you saved|discount|coupon|tip|gratuity|rounding|deposit|items?\s+sold|qty|count)\b/i;
const TOTAL_LINE = /\b(grand\s+)?total\b/i;
const SUBTOTAL_LINE = /\bsub\s?-?total\b/i;
const NOISE_LINE = /\b(street|st\.|ave|avenue|road|rd\.|blvd|suite|www\.|\.com|tel|phone|store\s*#?\s*\d|cashier|register|thank|receipt|survey|returns?|exchange|policy|member|rewards)\b/i;
const PHONE = /\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const pad = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function findDate(text: string): string | null {
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) return validDate(+m[3], +m[1], +m[2]);
  m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i);
  if (m) return validDate(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return null;
}

function toPrice(raw: string): number {
  return Math.abs(parseFloat(raw.replace(/[$\s]/g, "").replace(",", ".")));
}

/** Makes "DREO SPACE HEATER 6PK" read as "Dreo Space Heater 6pk", and drops leading item codes. */
export function cleanName(raw: string): string {
  const name = raw
    .replace(/^\s*\d{5,}\s+/, "") // leading SKU or UPC
    .replace(/^\s*[A-Z]\d{4}\s+/, "") // dental procedure code, like D1110
    .replace(/\s+\d{6,}\s*$/, "") // trailing UPC
    .replace(/^\s*\d+\s*[@x]\s*(\$?\d+[.,]\d{2})?\s*/i, "") // "2 @ 1.25" or "2 x"
    .replace(/[|_~=*#]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return name
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .slice(0, 60);
}

export function parseReceipt(text: string): ParsedReceipt {
  const rawLines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lines: string[] = [];
  let removedLines = 0;
  for (const line of rawLines) {
    if (isPaymentLine(line)) removedLines++;
    else lines.push(line);
  }

  const joined = lines.join("\n");
  const date = findDate(joined);

  // The store name is usually the first line with real words that isn't an address, phone or date.
  const merchantLine = lines.slice(0, 6).find((l) => /[a-z]{3,}/i.test(l) && !PHONE.test(l) && !findDate(l) && !PRICE_AT_END.test(l) && !/^\d/.test(l));
  const merchant = merchantLine ? cleanName(merchantLine) : "Unknown store";

  const items: ReceiptItem[] = [];
  let total: number | null = null;
  let subtotal: number | null = null;

  for (const line of lines) {
    const priceMatch = line.match(PRICE_AT_END);
    if (!priceMatch) continue;
    const price = toPrice(priceMatch[1]);
    if (SUBTOTAL_LINE.test(line)) { subtotal = price; continue; }
    if (TOTAL_LINE.test(line)) { total = Math.max(total ?? 0, price); continue; }
    if (NOT_AN_ITEM.test(line) || NOISE_LINE.test(line) || findDate(line)) continue;
    const name = cleanName(line.slice(0, priceMatch.index));
    // Skip lines that are mostly numbers, like "10.532 GAL @ 3.459".
    const letters = name.replace(/[^a-z]/gi, "").length;
    if (/[a-z]{2,}/i.test(name) && letters >= name.replace(/\s/g, "").length * 0.5) items.push({ name, price });
  }

  const gallons = joined.match(/(\d{1,3}\.\d{2,3})\s*(?:gal|gallons|g)\b/i);
  const ppg = joined.match(/(?:@|price\s*\/\s*gal(?:lon)?|\/\s*gal)\s*\$?\s*(\d\.\d{2,3})/i);
  const insurance = joined.match(/\b(?:insurance|ins\.?|plan)\s*(?:paid|payment|portion|pmt)[^\d\n]{0,40}(\d{1,5}[.,]\d{2})/i);
  const category = guessCategory(merchant, joined);
  // On medical bills the total is often the full charge; what you paid is the patient portion.
  const patient = joined.match(/\bpatient\s*(?:paid|portion|pays|responsibility|balance|pmt)[^\d\n]{0,40}(\d{1,5}[.,]\d{2})/i);
  if (patient) total = toPrice(patient[1]);
  // Gas receipts often list the grade without a price on the same line.
  if (category === "fuel" && items.length === 0 && (total ?? subtotal) !== null) {
    const grade = lines.find((l) => /\b(regular|unleaded|premium|diesel|plus|mid-?grade|super)\b/i.test(l) && !PRICE_AT_END.test(l));
    items.push({ name: grade ? cleanName(grade) : "Fuel", price: total ?? subtotal });
  }

  const returns = joined.match(/\b(?:return|exchange)[a-z]*\b[^\n]{0,40}?\b(\d{1,3})\s*days?\b/i);

  return {
    merchant,
    date,
    items,
    total: total ?? subtotal,
    removedLines,
    returnDays: returns ? Math.min(+returns[1], 365) : null,
    category,
    fuel: category === "fuel" && gallons ? { gallons: +gallons[1], pricePerGallon: ppg ? +ppg[1] : null } : null,
    insurancePaid: insurance ? toPrice(insurance[1]) : null,
  };
}
