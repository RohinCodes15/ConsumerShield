import { formatDay, formatMoney } from "./dates";
import type { ClaimReason, Purchase } from "./purchases";

export const REASON_LABEL: Record<ClaimReason, string> = {
  return: "Return it for a refund",
  warranty: "Use the warranty",
  recall: "Ask about the recall",
  "price-adjustment": "Ask for the price difference",
};

const ASK: Record<ClaimReason, (p: Purchase) => string> = {
  return: (p) => `I'd like to return the ${p.item} for a refund.`,
  warranty: (p) => `My ${p.item} has a problem, and I'd like to have it repaired or replaced under its warranty.`,
  recall: (p) => `I've seen a notice that the ${p.item} may be affected by a recall. I'd like to know if mine is affected and what you offer.`,
  "price-adjustment": (p) =>
    `The ${p.item} is now listed ${p.priceDrop ? `${formatMoney(p.priceDrop)} lower` : "for less"} than I paid. I'd like to ask for a refund of the difference.`,
};

const BRING: Record<ClaimReason, string[]> = {
  return: ["Your receipt or order number", "The item and its original packaging"],
  warranty: ["Your receipt or order number", "A short note or photo of the problem"],
  recall: ["Your receipt or order number", "The model or serial number on the item"],
  "price-adjustment": ["Your receipt or order number", "A link or screenshot of the lower price"],
};

export interface ClaimDraft {
  subject: string;
  body: string;
  bring: string[];
}

export function draftClaim(p: Purchase, reason: ClaimReason): ClaimDraft {
  const body = [
    "Hello,",
    "",
    ASK[reason](p),
    "",
    `I bought it from ${p.merchant} on ${formatDay(p.purchasedOn)} for ${formatMoney(p.price)}.`,
    "",
    "Please let me know the next steps and what you need from me.",
    "",
    "Thank you",
  ].join("\n");
  return { subject: `${REASON_LABEL[reason]}: ${p.item}`, body, bring: BRING[reason] };
}
