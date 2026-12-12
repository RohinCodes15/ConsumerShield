import { formatDay } from "@/lib/dates";
import type { Workspace } from "@/lib/claim-workspace";
import { NO_SOURCE_NOTE, ORIGIN_OURS, ORIGIN_SOURCE, TRUST_LABEL, TRUST_MEANING } from "@/lib/protection-copy";

const TONE: Record<Workspace["tone"], string> = { open: "bg-canvas", unknown: "border border-dashed border-line-strong bg-white", expired: "bg-warn-soft text-warn" };

/** Step 1: what we can and cannot say about eligibility, the official source, and where each instruction came from. */
export function ClaimCheckStep({ workspace }: { readonly workspace: Workspace }) {
  return (
    <div className="space-y-5 text-sm">
      <p className={`rounded-lg p-3 ${TONE[workspace.tone]}`}>
        {workspace.headline}
        {workspace.detail && <> {workspace.detail}</>}
      </p>
      {workspace.sources.length > 0 ? (
        <div>
          <h3 className="mb-2 text-muted">Official source</h3>
          <ul className="space-y-3">
            {workspace.sources.map((s) => (
              <li key={s.url} className="space-y-1">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{s.url}</a>
                {s.retrievedOn && <p className="text-muted">Retrieved {formatDay(s.retrievedOn)}.</p>}
                {s.verification === "reported" && <p className="text-warn">{TRUST_LABEL.reported}. {TRUST_MEANING.reported}</p>}
                {s.quote && <blockquote className="border-l-2 border-line-strong pl-3 text-muted">{s.quote}</blockquote>}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-muted">{NO_SOURCE_NOTE}</p>
      )}
      <div>
        <h3 className="mb-2 text-muted">Next steps</h3>
        <ol aria-label="Next steps" className="space-y-3">
          {workspace.instructions.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden="true" className="tabular mt-0.5 w-5 shrink-0 text-muted">{i + 1}</span>
              <span className="min-w-0 space-y-1">
                <span className="block">{step.text}</span>
                {step.source && <a href={step.source.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-shield underline underline-offset-4">{ORIGIN_SOURCE}: {step.source.host}</a>}
                {!step.source && workspace.instructions.some((s) => s.source) && <span className="block text-xs text-muted">{ORIGIN_OURS}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
