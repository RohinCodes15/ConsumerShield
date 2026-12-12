import { addDays, addMonths, daysBetween } from "../dates";
import { normalizeName } from "./normalize";
import { RETURN_RULES, WARRANTY_RULES, type PolicySource } from "./policy-data";

/** verified: official rule read and applied. estimated: weaker evidence. unknown: no rule. expired: deadline passed. */
export type ProtectionStatus = "verified" | "estimated" | "unknown" | "expired";

export interface SourceRef { readonly url: string; readonly retrievedOn: string; readonly effectiveOn: string | null; readonly quote: string | null; readonly verification: "verified" | "reported" }

export interface ReturnResult {
  readonly status: ProtectionStatus;
  readonly deadline: string | null;
  readonly daysLeft: number | null;
  readonly basis: string;
  readonly source: SourceRef | null;
  readonly caveats: readonly string[];
}

export interface WarrantyResult {
  readonly status: ProtectionStatus;
  readonly endsOn: string | null;
  readonly daysLeft: number | null;
  readonly basis: string;
  readonly source: SourceRef | null;
  readonly caveats: readonly string[];
}

const ref = (s: PolicySource): SourceRef => ({ url: s.url, retrievedOn: s.retrievedOn, effectiveOn: s.effectiveOn, quote: s.quote, verification: s.verification });
/**
 * Exact alias, or the alias with its final word cut short by print width or OCR ("apple stor").
 * Deliberately narrow: same word count, every earlier word identical, a cut of at most two letters
 * and at least four letters kept. Anything looser would again match "Apple Market" to Apple.
 */
export function merchantMatchesAlias(merchant: string, alias: string): boolean {
  if (merchant === alias) return true;
  const m = merchant.split(" ");
  const a = alias.split(" ");
  if (m.length !== a.length || m.length < 2 || !m.slice(0, -1).every((word, i) => word === a[i])) return false;
  const kept = m[m.length - 1];
  const full = a[a.length - 1];
  return kept.length >= 4 && full.length - kept.length <= 2 && full.startsWith(kept);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function settle(
  status: Exclude<ProtectionStatus, "expired">, deadline: string, today: string, basis: string,
  source: SourceRef | null, caveats: readonly string[],
): { status: ProtectionStatus; deadline: string; daysLeft: number; basis: string; source: SourceRef | null; caveats: readonly string[] } {
  const daysLeft = daysBetween(today, deadline);
  return { status: daysLeft < 0 ? "expired" : status, deadline, daysLeft, basis, source, caveats };
}

export function evaluateReturn(
  input: { merchant: string; purchaseDate: string; itemNames: readonly string[]; printedReturnDays: number | null },
  today: string,
): ReturnResult {
  const merchant = norm(input.merchant).replace(/ [0-9]+$/, "");
  const rule = RETURN_RULES.find((r) => r.aliases.some((a) => merchantMatchesAlias(merchant, a)));

  if (rule) {
    let deadline = addDays(input.purchaseDate, rule.windowDays);
    const caveats = [...rule.caveats];
    const basis = [`${rule.windowDays} days from ${rule.countsFrom}.`];
    for (const h of rule.holiday) {
      if (input.purchaseDate >= h.receivedFrom && input.purchaseDate <= h.receivedThrough && h.returnThrough > deadline) {
        deadline = h.returnThrough;
        basis.push(`Holiday policy: items received ${h.receivedFrom} to ${h.receivedThrough} can be returned through ${h.returnThrough}.`);
      }
    }
    const lines = input.itemNames.map(name => norm(name).replace(/\bgift ?cards?\b/g, "gift card").split(" "));
    const hits = rule.exclusions.filter(e => lines.some(line => e.words.every(word => line.includes(word))));
    for (const h of hits) caveats.push(h.note);
    if (hits.length) return { status: "unknown", deadline: null, daysLeft: null, source: ref(rule.source),
      basis: "This receipt includes items with special return restrictions. Check each item's eligibility on the official policy.", caveats };
    const status = "estimated" as const;
    return { ...settle(status, deadline, today, basis.join(" "), ref(rule.source), caveats) };
  }

  if (input.printedReturnDays !== null) {
    const deadline = addDays(input.purchaseDate, input.printedReturnDays);
    return settle("estimated", deadline, today, `Your receipt says returns are accepted within ${input.printedReturnDays} days. We have not checked this against the store's own policy.`, null,
      ["Exceptions such as opened electronics or sale items often apply. Check the store's policy."]);
  }

  return { status: "unknown", deadline: null, daysLeft: null, source: null,
    basis: `We have no verified return policy for ${input.merchant}. Check the store's return policy or your receipt.`, caveats: [] };
}

export function evaluateWarranty(input: { itemName: string; purchaseDate: string }, today: string): WarrantyResult {
  const words = norm(normalizeName(input.itemName).tokens.join(" ") + " " + input.itemName);
  const accessory = /\b(?:compatible|accessories|cases?|covers?|chargers?|cables?|controllers?|adapters?|parts?|refills?|cartridges?|gift ?cards?)\b/.test(words);
  const rule = !accessory && WARRANTY_RULES.find((r) => r.aliases.some((a) => ` ${words} `.includes(` ${a} `))
    && r.categories.some((c) => ` ${words} `.includes(` ${c} `))
    && !r.excludedWords.some((w) => ` ${words} `.includes(` ${w} `)));
  if (!rule) {
    return { status: "unknown", endsOn: null, daysLeft: null, source: null, caveats: [],
      basis: "We have no verified manufacturer warranty for this item. Check the box or the maker's website." };
  }
  const endsOn = addMonths(input.purchaseDate, rule.months);
  const status = "estimated" as const;
  const s = settle(status, endsOn, today, `${rule.maker} lists ${rule.months} months for ${rule.scope}, counted from ${rule.countsFrom}.`, ref(rule.source), rule.caveats);
  return { status: s.status, endsOn: s.deadline, daysLeft: s.daysLeft, basis: s.basis, source: s.source, caveats: s.caveats };
}
