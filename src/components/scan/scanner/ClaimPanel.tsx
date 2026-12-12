"use client";

import { useState } from "react";
import { formatDay } from "@/lib/dates";
import type { ClaimGuidance } from "@/lib/intel/claims";
import { Icon } from "@/components/ui/Icon";

const ELIGIBILITY: Record<ClaimGuidance["eligibility"], string> = {
  possible: "Might be possible",
  "missing-information": "Needs more information",
  expired: "The window appears to have passed",
};

function CopyDraft({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return <button type="button" onClick={copy} className="inline-flex items-center gap-1 text-sm underline underline-offset-4"><Icon name={copied ? "check" : "copy"} /> {copied ? "Copied" : "Copy draft"}</button>;
}

/** Guidance only. Nothing is sent: the draft is for the person to copy and edit. */
export function ClaimPanel({ claim }: { readonly claim: ClaimGuidance }) {
  return (
    <div className="space-y-3 border-t border-line pt-4 text-sm">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-base">{claim.item ?? "This purchase"}</span>
        <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">{ELIGIBILITY[claim.eligibility]}</span>
        {claim.deadline && <span className="text-muted">Deadline {formatDay(claim.deadline)}</span>}
      </p>
      <div>
        <p className="text-muted">Bring</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">{claim.documents.map((d) => <li key={d}>{d}</li>)}</ul>
      </div>
      <ol className="list-decimal space-y-1 pl-5">{claim.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <div className="space-y-2 rounded-lg bg-canvas p-3">
        <p className="whitespace-pre-wrap text-muted">{claim.draft}</p>
        <CopyDraft text={claim.draft} />
      </div>
      {claim.sources.length > 0 && (
        <p className="text-muted">Sources: {claim.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{i > 0 ? ", " : ""}{new URL(u).hostname}</a>)}</p>
      )}
    </div>
  );
}
