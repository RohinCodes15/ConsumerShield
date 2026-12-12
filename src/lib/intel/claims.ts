import { z } from "zod";
import type { ProtectionResult } from "./protect";

export const ClaimGuidanceSchema = z.object({
  kind: z.enum(["return", "warranty", "recall"]),
  lineIndex: z.number().int().nonnegative().optional(),
  item: z.string().nullable(),
  eligibility: z.enum(["possible", "missing-information", "expired"]),
  deadline: z.iso.date().nullable(),
  sources: z.array(z.url().refine((url) => new URL(url).protocol === "https:")),
  documents: z.array(z.string()), steps: z.array(z.string()),
  /** One per step: taken from the official source, or written by ConsumerShield. Absent on older saves. */
  stepOrigins: z.array(z.enum(["source", "ours"])).optional(),
  draft: z.string(),
});
export type ClaimGuidance = z.infer<typeof ClaimGuidanceSchema>;
/** What is kept on the device. The message is rebuilt from saved facts on demand, so it is never stored. */
export const SavedClaimSchema = ClaimGuidanceSchema.omit({ draft: true });
export type SavedClaim = z.infer<typeof SavedClaimSchema>;

/** Each kind asks only for what it can: a recall remedy is whatever the notice offers, not necessarily a refund. */
const ASKS: Record<ClaimGuidance["kind"], string> = {
  return: "whether a return or exchange is possible",
  warranty: "whether a warranty remedy is available",
  recall: "whether any recall notice applies to this product and what remedy the notice offers",
};

/** `details` are lines the user typed on this device. They sit between the request and the thanks, and are never stored. */
export function claimDraft(f: { readonly kind: ClaimGuidance["kind"]; readonly item: string | null; readonly merchant: string; readonly purchaseDate: string; readonly details?: readonly string[] }): string {
  const ask = `Hello, I purchased ${f.item ?? "these items"} from ${f.merchant} on ${f.purchaseDate}. I would like help checking ${ASKS[f.kind]}. Please confirm eligibility, required documents and the next steps before I send or return anything.`;
  return f.details && f.details.length > 0 ? `${ask}\n\n${f.details.join("\n")}\n\nThank you.` : `${ask} Thank you.`;
}

type Origin = "source" | "ours";
type Detail = readonly [text: string, origin: Origin];
export interface ProtectionResponse extends ProtectionResult { readonly claims: ClaimGuidance[] }

/** Templates only use structured evidence. No entitlement, amount or contact is invented. */
export function claimGuidance(result: ProtectionResult): ClaimGuidance[] {
  const closingSteps = (sources: readonly string[]) => sources.length > 0
    ? ["Confirm the exact product, purchase channel, condition and applicable exceptions on the official source.", "Use the official source page to locate current support or return instructions. Keep a copy of any response."]
    : ["Check the store's own website for its current policy, and use the contact details on your receipt or its site.", "Keep a copy of any response."];
  /** Basis and caveats are worded by ConsumerShield from a policy record, so they are never presented as the source's own text. */
  const ours = (texts: readonly string[]): Detail[] => texts.map((t): Detail => [t, "ours"]);
  const documents = ["Receipt or proof of purchase", "Product model and serial number", "Photos and a description of the issue"];
  const make = (kind: ClaimGuidance["kind"], item: string | null, status: string, deadline: string | null, sources: string[], details: readonly Detail[]): ClaimGuidance => ({
    kind, item, eligibility: status === "expired" ? "expired" : status !== "unknown" && sources.length ? "possible" : "missing-information",
    deadline, sources, documents,
    steps: [...details.map((d) => d[0]), ...closingSteps(sources)],
    stepOrigins: [...details.map((d) => d[1]), ...closingSteps(sources).map((): Origin => "ours")],
    draft: claimDraft({ kind, item, merchant: result.merchant, purchaseDate: result.purchaseDate }),
  });
  const out: ClaimGuidance[] = result.items.length ? [] : [make("return", null, result.returns.status, result.returns.deadline, result.returns.source ? [result.returns.source.url] : [], ours([result.returns.basis, ...result.returns.caveats]))];
  for (const [lineIndex, item] of result.items.entries()) {
    const first = out.length;
    const returns = item.returns ?? result.returns;
    out.push(make("return", item.name, returns.status, returns.deadline, returns.source ? [returns.source.url] : [], ours([returns.basis, ...returns.caveats])));
    out.push(make("warranty", item.name, item.warranty.status, item.warranty.endsOn, item.warranty.source ? [item.warranty.source.url] : [], ours([item.warranty.basis, ...item.warranty.caveats])));
    if (item.recall.status === "ok") for (const match of item.recall.matches) {
      out.push(make("recall", item.name, "possible", null, [match.notice.url], [
        ["A candidate notice is not confirmation that your unit is affected. Compare model, serial, batch and date identifiers.", "ours"],
        match.notice.remedy ? [match.notice.remedy, "source"] : ["The notice does not specify a remedy in the retrieved record. Read the official notice.", "ours"],
        ...match.evidence.map((e): Detail => [e, "ours"]),
      ]));
    }
    for (let i = first; i < out.length; i++) out[i].lineIndex = lineIndex;
  }
  return z.array(ClaimGuidanceSchema).parse(out);
}
