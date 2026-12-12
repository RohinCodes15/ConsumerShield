import { formatDay, formatMoney } from "./dates";
import { matchRecall } from "./alerts";
import type { ClaimReason, Purchase } from "./purchases";

export interface ClaimDraft {
  readonly subject: string;
  readonly body: string;
  readonly bring: readonly string[];
}

export const REASON_LABEL: Record<ClaimReason, string> = {
  return: "Return for a refund",
  warranty: "Use the warranty",
  recall: "Ask about a recall",
  "price-adjustment": "Ask for a price adjustment",
};

const ASK: Record<ClaimReason, (item: string) => string> = {
  return: (item) => `I'd like to return the ${item} for a refund.`,
  warranty: (item) => `The ${item} has a problem and I'd like to use its warranty.`,
  recall: (item) => `I'm asking whether the ${item} is affected by a safety notice and what remedy is available.`,
  "price-adjustment": (item) => `The price of the ${item} dropped after I bought it. Could you adjust the price I paid?`,
};

const BRING: Record<ClaimReason, readonly string[]> = {
  return: ["Your receipt or order number", "The item and its packaging, if you still have them"],
  warranty: ["Your receipt or order number", "A short description or photo of the problem"],
  recall: ["Your receipt or order number", "The model name or number on the product"],
  "price-adjustment": ["Your receipt or order number", "A screenshot of the lower price"],
};

/** Builds a plain, polite message. It is a template: it promises nothing about the outcome. */
export function draftClaim(p: Purchase, reason: ClaimReason): ClaimDraft {
  const recall = reason === "recall" ? matchRecall(p.item) : undefined;
  const lines = [
    "Hello,",
    "",
    ASK[reason](p.item),
    "",
    `Purchase: ${p.item}`,
    `Store: ${p.merchant}`,
    `Date: ${formatDay(p.purchasedOn)}`,
    `Price paid: ${formatMoney(p.price)}`,
    ...(recall ? [`Notice referenced: ${recall.id} (${recall.title})`] : []),
    "",
    "Please let me know the next steps and what you need from me.",
    "",
    "Thank you.",
  ];
  return { subject: `${REASON_LABEL[reason]}: ${p.item}`, body: lines.join("\n"), bring: BRING[reason] };
}
