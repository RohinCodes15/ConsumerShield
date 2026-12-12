import type { ReceiptItem } from "./schema";
import type { RecallNotice } from "./notice";
import { alnum, isStrongModel, leadWords, normalizeModel, normalizeName } from "./normalize";

export type MatchLevel = "listed" | "possible";

export interface RecallMatch {
  readonly notice: RecallNotice;
  readonly level: MatchLevel;
  readonly score: number;
  /** Short, plain reasons shown behind "Why this match". */
  readonly evidence: readonly string[];
}

const POSSIBLE_THRESHOLD = 0.45;
const MAX_MATCHES = 3;

const unique = <T,>(xs: readonly T[]) => [...new Set(xs)];

/** Model-like tokens in a notice ("DR-HSH015"), normalised. */
function noticeModels(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/\b[A-Za-z0-9][A-Za-z0-9-]{3,19}\b/g)) {
    const t = m[0];
    if (/[A-Za-z]/.test(t) && /\d/.test(t)) out.add(alnum(t));
  }
  return out;
}

function containment(itemTokens: readonly string[], noticeTokens: ReadonlySet<string>): number {
  if (itemTokens.length === 0) return 0;
  return itemTokens.filter((t) => noticeTokens.has(t) || noticeTokens.has(t.replace(/s$/, ""))).length / itemTokens.length;
}

export function scoreNotice(item: Pick<ReceiptItem, "name" | "model" | "upc">, notice: RecallNotice): RecallMatch | null {
  const name = normalizeName(item.name);
  const noticeText = `${notice.title} ${notice.productNames.join(" ")} ${notice.text}`;
  const noticeTokens = new Set(normalizeName(noticeText).tokens.flatMap((t) => [t, t.replace(/s$/, "")]));
  const firms = new Set([...notice.firms.flatMap((f) => normalizeName(f).tokens), ...leadWords(notice.title)]);
  const evidence: string[] = [];

  const brandMatch = name.brand !== null && (firms.has(name.brand) || noticeTokens.has(name.brand));
  const nameSim = containment(name.nouns, noticeTokens);
  const models = noticeModels(noticeText);
  const itemModel = isStrongModel(item.model) ? alnum(item.model) : null;
  const modelMatch = itemModel !== null && models.has(itemModel);
  const ambiguousModel = itemModel !== null && !modelMatch && [...models].some((m) => normalizeModel(m) === normalizeModel(itemModel));
  const modelConflict = itemModel !== null && models.size > 0 && !modelMatch && !ambiguousModel && brandMatch;
  const barcodeTokens = [...notice.upcs, notice.codeInfo ?? ""].flatMap((value) => value.match(/(?<![A-Za-z0-9])\d{12,14}(?![A-Za-z0-9])/g) ?? []);
  const upcMatch = !!item.upc && barcodeTokens.includes(item.upc);

  // Same brand but a different model than every model the notice names: a hard negative, not a candidate.
  if (modelConflict && !upcMatch) return null;

  if (upcMatch) evidence.push("The barcode on your receipt appears in the notice.");
  if (ambiguousModel) evidence.push("The model resembles a notice identifier after OCR character substitutions; confirm every character.");
  if (modelMatch) evidence.push(`Model ${item.model} is named in the notice.`);
  if (brandMatch) evidence.push(`The brand "${name.brand}" matches.`);
  if (nameSim > 0) evidence.push(`${Math.round(nameSim * 100)}% of the item words appear in the notice.`);

  const score = Math.min(1, (upcMatch ? 0.9 : 0) + (modelMatch ? 0.5 : ambiguousModel ? 0.25 : 0) + (brandMatch ? 0.25 : 0) + 0.35 * nameSim);

  // FDA entries stay "possible" even with a barcode: affected lots and dates still need verification.
  const canBeListed = notice.source === "cpsc";
  const listed = canBeListed && (upcMatch || (modelMatch && (brandMatch || nameSim >= 0.5)));
  if (listed) return { notice, level: "listed", score, evidence };

  const possible = upcMatch || (ambiguousModel && brandMatch) || (brandMatch && nameSim >= 0.5) || (nameSim >= 0.75 && name.nouns.length >= 2) || (modelMatch && !brandMatch);
  if (possible && score >= POSSIBLE_THRESHOLD) return { notice, level: "possible", score, evidence };
  return null;
}

/** Rank candidates: listed first, then by score, newest first on ties; keep the top few. */
export function rankMatches(item: Pick<ReceiptItem, "name" | "model" | "upc">, notices: readonly RecallNotice[]): RecallMatch[] {
  const seen = new Set<string>();
  const matches: RecallMatch[] = [];
  for (const n of notices) {
    const key = `${n.source}:${n.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const m = scoreNotice(item, n);
    if (m) matches.push(m);
  }
  matches.sort((a, b) => (a.level === b.level ? 0 : a.level === "listed" ? -1 : 1) || b.score - a.score || b.notice.publishedOn.localeCompare(a.notice.publishedOn));
  return unique(matches).slice(0, MAX_MATCHES);
}
