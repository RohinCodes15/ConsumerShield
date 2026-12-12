import { formatDay, formatMoney } from "./dates";
import {
  ALL_ITEMS_ON_RECEIPT, CLAIM_DOCUMENT_HINTS, CLAIM_HEADLINE, NO_VERIFIED_DATE, RECALL_STATE_LABEL, TRUST_LABEL,
} from "./protection-copy";
import { claimDraft, type SavedClaim } from "./intel/claims";
import type { Purchase, SavedSource } from "./purchases";
import { effectiveLevel } from "./recall-radar";
import { returnEvent, warrantyEvent } from "./timeline";

export type ClaimTone = "open" | "unknown" | "expired";

export interface Fact {
  readonly label: string;
  readonly value: string;
  /** Where we got it: the receipt the user confirmed, or an official page. */
  readonly from: "receipt" | "official" | "ours";
}
export interface Needed { readonly id: string; readonly label: string; readonly hint: string | null }
export interface SourceLink { readonly url: string; readonly host: string }
export interface Instruction { readonly text: string; /** Set only for steps taken from the official source. */ readonly source: SourceLink | null }
export interface SourceInfo extends SourceLink {
  readonly retrievedOn: string | null; readonly quote: string | null;
  /** "reported" means the page was read once and could not be re-checked. */
  readonly verification: "verified" | "reported" | null;
}
export interface Workspace {
  readonly tone: ClaimTone;
  readonly headline: string;
  readonly detail: string;
  readonly deadline: string | null;
  readonly known: readonly Fact[];
  readonly needed: readonly Needed[];
  readonly instructions: readonly Instruction[];
  readonly sources: readonly SourceInfo[];
}
export interface ClaimDetails { readonly reference: string; readonly identifiers: string; readonly problem: string }

const MAX_DETAIL = 500;
const hostOf = (url: string) => new URL(url).hostname;

/** What the user typed, kept on one line so it cannot add paragraphs or fake message structure. */
export const cleanDetail = (text: string): string => text.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim().slice(0, MAX_DETAIL);

function savedSourceFor(p: Purchase, url: string | undefined): SavedSource | undefined {
  const prot = p.protection;
  return [prot?.returnSource, prot?.warrantySource].find((s) => s !== undefined && s.url === url);
}

function windowFact(p: Purchase, claim: SavedClaim, today: string): Fact | null {
  const event = claim.kind === "return" ? returnEvent(p, today) : claim.kind === "warranty" ? warrantyEvent(p, today) : null;
  if (!event) return null;
  if (event.date === null || event.trust === null || event.trust === "unknown") return { label: "Window", value: NO_VERIFIED_DATE, from: "ours" };
  return { label: "Window", value: `${TRUST_LABEL[event.trust]}. ${event.summary}`, from: event.source ? "official" : "ours" };
}

function recallFacts(p: Purchase, claim: SavedClaim): Fact[] {
  // FDA notices all share one search link, so a link that fits several notices cannot say which one this claim is about.
  const matching = p.protection?.recalls.filter((r) => r.url === claim.sources[0]) ?? [];
  if (matching.length !== 1) return [];
  const notice = matching[0];
  const where = `${notice.source === "fda" ? "FDA" : "CPSC"}${notice.noticeId ? ` ${notice.noticeId}` : ""}, published ${formatDay(notice.publishedOn)}`;
  return [
    { label: "Notice", value: `${notice.title} (${where})`, from: "official" },
    { label: "Match", value: RECALL_STATE_LABEL[effectiveLevel(notice) === "listed" ? "listed" : "possible"], from: "ours" },
    ...(notice.hazard ? [{ label: "Hazard (from the notice)", value: notice.hazard, from: "official" as const }] : []),
    ...(notice.remedy ? [{ label: "Remedy (from the notice)", value: notice.remedy, from: "official" as const }] : []),
  ];
}

export function buildWorkspace(p: Purchase, claim: SavedClaim, today: string): Workspace {
  const tone: ClaimTone = claim.eligibility === "expired" ? "expired" : claim.eligibility === "missing-information" ? "unknown" : "open";
  const headline = tone === "open" ? (claim.kind === "recall" ? CLAIM_HEADLINE.openRecall : CLAIM_HEADLINE.open) : CLAIM_HEADLINE[tone];
  const primary = savedSourceFor(p, claim.sources[0]);
  const known: Fact[] = [
    { label: "Store", value: p.merchant, from: "receipt" },
    { label: "Item", value: claim.item ?? ALL_ITEMS_ON_RECEIPT, from: "receipt" },
    { label: "Purchase date", value: formatDay(p.purchasedOn), from: "receipt" },
    { label: "Price on receipt", value: formatMoney(p.price), from: "receipt" },
    ...[windowFact(p, claim, today)].filter((f): f is Fact => f !== null),
    ...(primary ? [{ label: "Policy source", value: `${hostOf(primary.url)}, retrieved ${formatDay(primary.retrievedOn)}`, from: "official" as const }] : []),
    ...(claim.kind === "recall" ? recallFacts(p, claim) : []),
  ];
  // Origins only count when there is one per step. A mismatched list could attribute our words to the source.
  const origins = claim.stepOrigins?.length === claim.steps.length ? claim.stepOrigins : null;
  const link: SourceLink | null = claim.sources[0] ? { url: claim.sources[0], host: hostOf(claim.sources[0]) } : null;
  return {
    tone, headline, deadline: tone === "unknown" ? null : claim.deadline,
    detail: tone !== "unknown" && claim.deadline ? `Deadline: ${formatDay(claim.deadline)}.` : "",
    known,
    needed: claim.documents.map((label, i) => ({ id: `${i}`, label, hint: CLAIM_DOCUMENT_HINTS[label] ?? null })),
    instructions: claim.steps.map((text, i) => ({ text, source: origins?.[i] === "source" ? link : null })),
    sources: claim.sources.map((url) => {
      const saved = savedSourceFor(p, url);
      return { url, host: hostOf(url), retrievedOn: saved?.retrievedOn ?? null, quote: saved?.quote ?? null, verification: saved?.verification ?? null };
    }),
  };
}

/** The message as the user sees it before editing. Built from saved facts and what they typed here, never stored. */
export function buildDraft(p: Purchase, claim: SavedClaim, details: ClaimDetails): string {
  const lines = ([["Order or receipt number", details.reference], ["Model and serial number", details.identifiers], ["What happened", details.problem]] as const)
    .map(([label, value]) => [label, cleanDetail(value)] as const)
    .filter(([, value]) => value !== "")
    .map(([label, value]) => `${label}: ${value}`);
  return claimDraft({ kind: claim.kind, item: claim.item === null ? null : cleanDetail(claim.item), merchant: cleanDetail(p.merchant), purchaseDate: p.purchasedOn, details: lines });
}
