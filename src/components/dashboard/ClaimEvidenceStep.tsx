import type { ClaimDetails, Workspace } from "@/lib/claim-workspace";
import { FROM_OURS, FROM_RECEIPT, ORIGIN_SOURCE } from "@/lib/protection-copy";

const FROM_LABEL = { receipt: FROM_RECEIPT, official: ORIGIN_SOURCE, ours: FROM_OURS } as const;

const FIELD = "w-full rounded-lg border border-line bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shield";

interface Props {
  readonly workspace: Workspace;
  readonly ticked: ReadonlySet<string>;
  readonly details: ClaimDetails;
  readonly onTick: (id: string, checked: boolean) => void;
  readonly onDetails: (next: ClaimDetails) => void;
}

/** Step 2: facts we already hold (solid) beside what only the user can bring (dashed, tickable). */
export function ClaimEvidenceStep({ workspace, ticked, details, onTick, onDetails }: Props) {
  return (
    <div className="space-y-6 text-sm">
      <div className="grid gap-6 md:grid-cols-[1fr_auto_1fr]">
        <section>
          <h3 className="mb-2 text-muted">On file</h3>
          <ul aria-label="On file" className="space-y-3">
            {workspace.known.map((fact) => (
              <li key={`${fact.label}-${fact.value}`} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-ink" />
                <span className="min-w-0 space-y-0.5">
                  <span className="block">{`${fact.label}: ${fact.value}`}</span>
                  <span className="block text-xs text-muted">{FROM_LABEL[fact.from]}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <div aria-hidden="true" className="hidden border-l border-dashed border-line-strong md:block" />
        <fieldset>
          <legend className="mb-2 text-muted">You bring</legend>
          <div className="space-y-3">
            {workspace.needed.map((item) => (
              <label key={item.id} className="flex cursor-pointer gap-2.5 rounded-lg border border-dashed border-line-strong p-3 has-[:checked]:border-solid has-[:checked]:border-ink has-[:checked]:bg-canvas has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-shield">
                <input type="checkbox" checked={ticked.has(item.id)} onChange={(e) => onTick(item.id, e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-ink" />
                <span className="min-w-0 space-y-0.5">
                  <span className="block">{item.label}</span>
                  {item.hint && <span className="block text-xs text-muted">{item.hint}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <fieldset className="space-y-3 border-t border-dashed border-line-strong pt-5">
        <legend className="mb-1 text-muted">Add to your message (optional)</legend>
        <label className="block space-y-1.5"><span>Order or receipt number (optional)</span>
          <input type="text" autoComplete="off" maxLength={120} value={details.reference} onChange={(e) => onDetails({ ...details, reference: e.target.value })} className={FIELD} /></label>
        <label className="block space-y-1.5"><span>Model and serial number (optional)</span>
          <input type="text" autoComplete="off" maxLength={120} value={details.identifiers} onChange={(e) => onDetails({ ...details, identifiers: e.target.value })} className={FIELD} /></label>
        <label className="block space-y-1.5"><span>What went wrong (optional)</span>
          <textarea rows={3} maxLength={500} value={details.problem} onChange={(e) => onDetails({ ...details, problem: e.target.value })} className={`${FIELD} resize-y`} /></label>
      </fieldset>
    </div>
  );
}
