import { formatDay, formatMoney } from "./dates";
import type { ClaimReason, Item, Purchase } from "./purchases";
import type { RecallMatch } from "./recalls";

export const REASON_LABEL: Record<ClaimReason, string> = {
  recall: "Ask about the recall",
  return: "Return it for a refund",
};

export interface ClaimDraft {
  subject: string;
  body: string;
  bring: string[];
}

export function draftClaim(p: Purchase, item: Item, reason: ClaimReason, recall?: RecallMatch): ClaimDraft {
  const paid = item.price !== null ? ` for ${formatMoney(item.price)}` : "";
  const ask =
    reason === "recall"
      ? `I bought the ${item.name}, and it appears to be covered by a recall${recall ? ` (${recall.reference})` : ""}. I'd like a refund, repair or replacement, whichever the recall offers.`
      : `I'd like to return the ${item.name} for a refund.`;
  const body = [
    "Hello,",
    "",
    ask,
    "",
    `I bought it at ${p.merchant} on ${formatDay(p.purchasedOn)}${paid}.`,
    "",
    "Please let me know the next steps and what you need from me.",
    "",
    "Thank you",
  ].join("\n");
  const bring = reason === "recall"
    ? ["Your receipt", "The model, lot or batch number on the product", "A photo of the product label"]
    : ["Your receipt", "The item and its original packaging"];
  return { subject: `${REASON_LABEL[reason]}: ${item.name}`, body, bring };
}
