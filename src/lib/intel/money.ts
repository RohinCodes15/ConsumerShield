/** Parse "59.99", "$1,234.50", "59,99", "(5.00)" or "5.00-" into integer cents; null if not money. */
export function parseCents(raw: string): number | null {
  let s = raw.trim().replace(/[$\s]/g, "");
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith("-")) { negative = true; s = s.slice(1); }
  // European-style "59,99" (comma then exactly two digits, no dot) becomes a decimal point.
  if (/^\d{1,6},\d{2}$/.test(s)) s = s.replace(",", ".");
  s = s.replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const value = Math.round(Number(s) * 100);
  return negative ? -value : value;
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}
