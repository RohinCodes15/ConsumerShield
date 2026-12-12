import { z } from "zod";
import type { ProtectionResult } from "./protect";

export const ClaimGuidanceSchema = z.object({
  kind: z.enum(["return", "warranty", "recall"]),
  lineIndex: z.number().int().nonnegative().optional(),
  item: z.string().nullable(),
  eligibility: z.enum(["possible", "missing-information", "expired"]),
  deadline: z.iso.date().nullable(),
  sources: z.array(z.url().refine((url) => new URL(url).protocol === "https:")),
  documents: z.array(z.string()), steps: z.array(z.string()), draft: z.string(),
});
export type ClaimGuidance = z.infer<typeof ClaimGuidanceSchema>;
/** What is kept on the device. The message is rebuilt from saved facts on demand, so it is never stored. */
export const SavedClaimSchema = ClaimGuidanceSchema.omit({ draft: true });
export type SavedClaim = z.infer<typeof SavedClaimSchema>;

export function claimDraft(f: { readonly kind: ClaimGuidance["kind"]; readonly item: string | null; readonly merchant: string; readonly purchaseDate: string }): string {
  return `Hello, I purchased ${f.item ?? "these items"} from ${f.merchant} on ${f.purchaseDate}. I would like help checking whether a ${f.kind} remedy, refund or replacement is available. Please confirm eligibility, required documents and the next steps before I send or return anything. Thank you.`;
}
export interface ProtectionResponse extends ProtectionResult { readonly claims: ClaimGuidance[] }

/** Templates only use structured evidence. No entitlement, amount or contact is invented. */
export function claimGuidance(result: ProtectionResult): ClaimGuidance[] {
  const documents = ["Receipt or proof of purchase", "Product model and serial number", "Photos and a description of the issue"];
  const make = (kind: ClaimGuidance["kind"], item: string | null, status: string, deadline: string | null, sources: string[], details: string[]): ClaimGuidance => ({
    kind, item, eligibility: status === "expired" ? "expired" : status !== "unknown" && sources.length ? "possible" : "missing-information",
    deadline, sources, documents,
    steps: [...details, "Confirm the exact product, purchase channel, condition and applicable exceptions on the official source.", "Use the official source page to locate current support or return instructions. Keep a copy of any response."],
    draft: claimDraft({ kind, item, merchant: result.merchant, purchaseDate: result.purchaseDate }),
  });
  const out: ClaimGuidance[] = result.items.length ? [] : [make("return", null, result.returns.status, result.returns.deadline, result.returns.source ? [result.returns.source.url] : [], [result.returns.basis, ...result.returns.caveats])];
  for (const [lineIndex, item] of result.items.entries()) {
    const first = out.length;
    const returns = item.returns ?? result.returns;
    out.push(make("return", item.name, returns.status, returns.deadline, returns.source ? [returns.source.url] : [], [returns.basis, ...returns.caveats]));
    out.push(make("warranty", item.name, item.warranty.status, item.warranty.endsOn, item.warranty.source ? [item.warranty.source.url] : [], [item.warranty.basis, ...item.warranty.caveats]));
    if (item.recall.status === "ok") for (const match of item.recall.matches) {
      out.push(make("recall", item.name, "possible", null, [match.notice.url], ["A candidate notice is not confirmation that your unit is affected. Compare model, serial, batch and date identifiers.", match.notice.remedy ?? "The notice does not specify a remedy in the retrieved record. Read the official notice.", ...match.evidence]));
    }
    for (let i = first; i < out.length; i++) out[i].lineIndex = lineIndex;
  }
  return z.array(ClaimGuidanceSchema).parse(out);
}
