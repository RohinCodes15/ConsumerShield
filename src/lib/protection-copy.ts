/** Every status word the timeline shows. One place, so the wording stays honest and a test can read all of it. */
export type Trust = "verified" | "estimated" | "reported" | "expired" | "unknown";

export const TRUST_LABEL: Record<Trust, string> = {
  verified: "Verified",
  estimated: "Estimated",
  reported: "Reported, not confirmed",
  expired: "Expired",
  unknown: "Unknown",
};

/** What each word means, shown with the evidence for a milestone. */
export const TRUST_MEANING: Record<Trust, string> = {
  verified: "Confirmed against the store's own published policy.",
  estimated: "Worked out from a policy or a printed receipt line. Exceptions can apply.",
  reported: "Taken from a page we read once and could not re-check.",
  expired: "The date has passed. Asking can still be worth it.",
  unknown: "We have no verified source for this, so no date is shown.",
};

export const NO_RETURN_POLICY = "No verified return policy for this store.";
export const NO_WARRANTY_TERM = "No verified warranty term for this item. Check the manual or the maker's site.";
export const LEGACY_EVIDENCE = "This purchase was saved before source details were kept. Scan the receipt again to see them.";
export const DEMO_NOTE = "Demo data. Made up for this example.";
export const STALE_NOTE = "This policy was last read more than 90 days ago and may be out of date.";

/** Short phrases used in the timeline, exposed so the wording check can read them. */
export const PROTECTION_WORDS: readonly string[] = [
  ...Object.values(TRUST_LABEL), ...Object.values(TRUST_MEANING),
  NO_RETURN_POLICY, NO_WARRANTY_TERM, LEGACY_EVIDENCE, DEMO_NOTE, STALE_NOTE,
];

/** How a saved product stands against the official recall lists. */
export type RadarState = "listed" | "possible" | "none" | "incomplete" | "unavailable" | "skipped" | "unchecked" | "demo";

export const RECALL_STATE_LABEL: Record<RadarState, string> = {
  listed: "Listed in a recall notice",
  possible: "Possible match, not confirmed",
  none: "No listed recall found",
  incomplete: "Check incomplete",
  unavailable: "Couldn't reach the recall databases",
  skipped: "Not searched",
  unchecked: "Not checked yet",
  demo: "Demo",
};

export const LISTED_NOTE = "The model on your receipt appears in this notice. Check your unit's serial number or date code in the notice.";
export const POSSIBLE_NOTE = "Matched on the product name only. Read the notice to see whether it covers your product.";
export const FDA_NOTE = "FDA notices are always shown as possible. Confirm on FDA's site.";
export const FDA_LINK_TEXT = "Search FDA for this product";
export const CPSC_LINK_TEXT = "Read the official notice";
export const INCOMPLETE_NOTE = "One official source did not answer, so this check is incomplete. Re-check to try again.";
export const UNAVAILABLE_NOTE = "The official recall services did not respond. This is not a safety result. Re-check later.";
export const SKIPPED_NOTE = "The item name is too short to search. Scan the receipt again with the brand and product type.";
export const UNCHECKED_NOTE = "This purchase has no saved protection details. Scan the receipt again to check it.";
export const DEMO_RECALL_NOTE = "Demo data has no recall check. Scan a receipt to check a real purchase.";
export const NO_MATCH_SUFFIX = "That is not a safety result.";
export const RECHECK_SCOPE_NOTE = "A re-check searches by product name, plus the model or barcode saved from your receipt when it had one. It adds notices and never removes an earlier match, so earlier matches stay on file.";
export const REMEDY_LABEL = "Remedy as listed in the notice";
export const HAZARD_LABEL = "Hazard as listed in the notice";

export const RECALL_WORDS: readonly string[] = [
  ...Object.values(RECALL_STATE_LABEL), LISTED_NOTE, POSSIBLE_NOTE, FDA_NOTE, FDA_LINK_TEXT, CPSC_LINK_TEXT, INCOMPLETE_NOTE,
  UNAVAILABLE_NOTE, SKIPPED_NOTE, UNCHECKED_NOTE, DEMO_RECALL_NOTE, NO_MATCH_SUFFIX, RECHECK_SCOPE_NOTE, REMEDY_LABEL, HAZARD_LABEL,
];

/** Claim workspace wording. Nothing here states an amount, a contact or an outcome. */
export const CLAIM_HEADLINE = {
  open: "Possibly eligible. This is an estimate, not a confirmation.",
  openRecall: "Possible match. This is an estimate, not a confirmation that the notice covers your unit.",
  unknown: "Not enough verified information to tell. Check the official source.",
  expired: "The window appears to have passed. The official source may still help.",
} as const;

export const NO_VERIFIED_DATE = "No verified date";
export const ALL_ITEMS_ON_RECEIPT = "All items on this receipt";
export const CLAIM_DOCUMENT_HINTS: Readonly<Record<string, string>> = {
  "Receipt or proof of purchase": "Your receipt image and text are not stored here. Use your paper receipt, email or order confirmation.",
  "Product model and serial number": "Check the product label, its box or the manual.",
  "Photos and a description of the issue": "Add these if you are reporting a problem with the product.",
};
export const CLAIM_PRIVATE_NOTE = "Your message and these details stay in this window. They are not saved.";
export const CLAIM_EXPIRED_NOTE = "The date we estimated has passed. You can still ask, and the store decides. Nothing here says it will agree.";
export const CLAIM_UNKNOWN_NOTE = "We could not verify a window for this. Read the official source before you rely on any date.";
export const CLAIM_SEND_NOTE = "ConsumerShield does not contact the store for you. Copy this message and send it yourself. Store policies differ, and a refund or replacement is never guaranteed.";
export const ORIGIN_SOURCE = "From the official source";
export const ORIGIN_OURS = "ConsumerShield checklist";
export const FROM_RECEIPT = "From your receipt";
export const FROM_OURS = "Worked out by ConsumerShield";
export const EDIT_STALE_NOTE = "You edited the message after changing details. The details you changed since are not in it. Rebuild to include them.";
export const NO_SOURCE_NOTE = "No official source is on file for this. Check the store's own site before you rely on anything here.";
