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
