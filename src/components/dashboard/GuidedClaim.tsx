import type { RefObject } from "react";
import { formatDay } from "@/lib/dates";
import type { SavedClaim } from "@/lib/intel/claims";
import { Icon } from "@/components/ui/Icon";

const ELIGIBILITY: Record<SavedClaim["eligibility"], string> = {
  possible: "Possibly eligible. This is an estimate, not a confirmation.",
  "missing-information": "Not enough verified information to tell. Check the official source.",
  expired: "The window appears to have passed. The official source may still help.",
};

interface Props { readonly claim: SavedClaim; /** Built from the saved purchase when the sheet opens; it is not kept in storage. */ readonly draft: string; readonly messageRef: RefObject<HTMLTextAreaElement | null> }

/** Claim guidance from the protection API. All values render as text nodes; links are HTTPS-only by schema. */
export function GuidedClaim({ claim, draft, messageRef }: Props) {
  return (
    <>
      <p className="rounded-lg bg-canvas p-3 text-sm">
        {ELIGIBILITY[claim.eligibility]}
        {claim.deadline && <> Deadline: {formatDay(claim.deadline)}.</>}
      </p>
      {claim.sources.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-muted">Official source</p>
          <ul className="space-y-1 text-sm">
            {claim.sources.map((url) => (
              <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{url}</a></li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm text-muted">Next steps</p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">{claim.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <div>
        <p className="mb-2 text-sm text-muted">Have these ready</p>
        <ul className="space-y-1.5 text-sm">
          {claim.documents.map((d) => <li key={d} className="flex items-start gap-2"><span className="mt-0.5 text-shield"><Icon name="check" /></span>{d}</li>)}
        </ul>
      </div>
      <div>
        <label htmlFor="claim-message" className="mb-2 block text-sm text-muted">Your message. Edit it if you like.</label>
        <textarea id="claim-message" ref={messageRef} key={`${claim.kind}-${claim.item}`} defaultValue={draft} rows={6}
          className="field-sizing-content max-h-[40vh] w-full resize-y rounded-lg border border-line bg-canvas p-3 text-sm leading-6" />
      </div>
    </>
  );
}
