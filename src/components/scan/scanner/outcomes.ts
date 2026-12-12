import { formatDay } from "@/lib/dates";
import type { ProtectionResponse } from "@/lib/intel/claims";

export type Kind = "return" | "warranty" | "recall";
export type Tone = "ok" | "warn" | "quiet";
export interface Outcome { readonly kind: Kind; readonly title: string; readonly headline: string; readonly detail: string; readonly tone: Tone }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One summary per protection kind, derived only from the server result. Nothing is inferred beyond it. */
export function summarize(result: ProtectionResponse): readonly Outcome[] {
  const r = result.returns;
  const returnOutcome: Outcome = {
    kind: "return", title: "Return window",
    headline: r.status === "expired" ? "Window has passed" : r.deadline ? `Until ${formatDay(r.deadline)}` : "No window found",
    detail: r.status === "verified" ? "Verified" : r.status === "estimated" ? "Estimate" : r.status === "expired" ? "Expired" : "Unknown",
    tone: r.status === "verified" || r.status === "estimated" ? "ok" : "quiet",
  };

  const known = result.items.filter((i) => i.warranty.status === "verified" || i.warranty.status === "estimated").length;
  const warrantyOutcome: Outcome = {
    kind: "warranty", title: "Warranty",
    headline: known > 0 ? `${known} of ${plural(result.items.length, "item")}` : "None verified",
    detail: known > 0 ? "Manufacturer terms found" : "Check the box or the maker's site",
    tone: known > 0 ? "ok" : "quiet",
  };

  const unavailable = result.items.filter((i) => i.recall.status === "unavailable").length;
  const notices = result.items.reduce((n, i) => n + (i.recall.status === "ok" ? i.recall.matches.length : 0), 0);
  const recallOutcome: Outcome = {
    kind: "recall", title: "Recalls",
    headline: notices > 0 ? `${plural(notices, "notice")} to read` : unavailable > 0 ? "Check unavailable" : "No notice found",
    detail: notices > 0 ? "Compare model and serial" : unavailable > 0 ? `${plural(unavailable, "item")} not checked` : "Not proof an item is safe",
    tone: notices > 0 ? "warn" : "quiet",
  };
  return [returnOutcome, warrantyOutcome, recallOutcome];
}
