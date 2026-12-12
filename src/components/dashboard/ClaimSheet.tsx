"use client";

import { useEffect, useRef, useState } from "react";
import { matchRecall } from "@/lib/alerts";
import { REASON_LABEL, draftClaim } from "@/lib/claim";
import { todayIso } from "@/lib/dates";
import type { ClaimReason, Purchase } from "@/lib/purchases";
import { setClaim } from "@/lib/store";
import { Icon } from "@/components/ui/Icon";
import { ClaimWorkspace } from "./ClaimWorkspace";

interface Props {
  purchase: Purchase;
  reason: ClaimReason;
  onClose: () => void;
}

type CopyState = "idle" | "copied" | "failed";

function availableReasons(p: Purchase): ClaimReason[] {
  // Real receipts offer only what the protection API returned. Demo templates never apply to them.
  if (p.protection) return [...new Set((p.protection.claims ?? []).map((c) => c.kind))];
  const reasons: ClaimReason[] = ["return", "warranty"];
  if (matchRecall(p.item)) reasons.push("recall");
  if (p.priceDrop && p.priceDrop > 0) reasons.push("price-adjustment");
  return reasons;
}

/** Guided claim: confirm the request, review a plain message, copy it, mark it sent. Nothing is sent for the user. */
export function ClaimSheet({ purchase, reason: initialReason, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState(initialReason);
  const [choosing, setChoosing] = useState(false);
  const [copy, setCopy] = useState<CopyState>("idle");
  const draft = draftClaim(purchase, reason);
  const message = useRef<HTMLTextAreaElement>(null);
  // null for demo purchases; an array (possibly empty, on older saves) for real receipts.
  const claims = purchase.protection ? purchase.protection.claims ?? [] : null;
  const guided = claims ? claims.find((c) => c.kind === reason) ?? claims[0] : undefined;
  const sent = purchase.claim?.sent === true && purchase.claim.reason === reason;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.current?.value ?? `${draft.subject}\n\n${draft.body}`);
      setCopy("copied");
      setClaim(purchase.id, { reason, startedOn: purchase.claim?.startedOn ?? todayIso(), sent: false });
    } catch {
      setCopy("failed");
    }
  };

  const markSent = () => setClaim(purchase.id, { reason, startedOn: purchase.claim?.startedOn ?? todayIso(), sent: true });

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="claim-title"
      className="m-auto w-[min(720px,calc(100vw-24px))] rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40"
    >
      <div className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
        <div>
          <h2 id="claim-title" className="text-xl">{REASON_LABEL[guided?.kind ?? reason]}</h2>
          <p className="mt-1 text-sm text-muted">{purchase.item} from {purchase.merchant}</p>
        </div>
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-md px-2 py-1 text-sm hover:bg-canvas">Close</button>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {choosing ? (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm text-muted">What do you want to ask for?</legend>
            {availableReasons(purchase).map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 text-sm has-[:checked]:border-shield has-[:checked]:bg-shield-soft">
                <input type="radio" name="reason" checked={r === reason} onChange={() => { setReason(r); setChoosing(false); setCopy("idle"); }} className="accent-shield" />
                {REASON_LABEL[r]}
              </label>
            ))}
          </fieldset>
        ) : claims && !guided ? (
          <p className="rounded-lg bg-canvas p-3 text-sm">This purchase was saved before claim guidance existed. Scan the receipt again to get official-source guidance for it.</p>
        ) : guided ? (
          <ClaimWorkspace key={`${guided.kind}-${guided.item}`} purchase={purchase} claim={guided} sent={sent}
            onCopied={() => setClaim(purchase.id, { reason, startedOn: purchase.claim?.startedOn ?? todayIso(), sent: false })} onMarkSent={markSent} onChangeRequest={() => setChoosing(true)} />
        ) : (
          <>
            <div>
              <label htmlFor="claim-message" className="mb-2 block text-sm text-muted">Your message. Edit it if you like.</label>
              <textarea id="claim-message" ref={message} key={reason} defaultValue={draft.body} rows={6}
                className="field-sizing-content max-h-[40vh] w-full resize-y rounded-lg border border-line bg-canvas p-3 text-sm leading-6" />
            </div>
            <div>
              <p className="mb-2 text-sm text-muted">Have these ready</p>
              <ul className="space-y-1.5 text-sm">
                {draft.bring.map((b) => <li key={b} className="flex items-start gap-2"><span className="mt-0.5 text-shield"><Icon name="check" /></span>{b}</li>)}
              </ul>
            </div>
            <p className="rounded-lg bg-canvas p-3 text-xs text-muted">
              ConsumerShield does not contact the store for you. Copy this message and send it yourself. Store policies differ, and a refund or replacement is never guaranteed.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <button type="button" onClick={copyMessage}
                className="inline-flex h-[43px] w-full items-center justify-center gap-2 sm:w-auto rounded-md bg-shield px-4 text-white transition-[color,background-color,transform] duration-300 ease-ramp active:scale-[0.98] hover:bg-shield-hover">
                <Icon name="copy" /> Copy message
              </button>
              {sent ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-ok"><Icon name="check" /> Marked as sent</span>
              ) : (
                <button type="button" onClick={markSent} className="text-sm underline underline-offset-4">Mark as sent</button>
              )}
              <button type="button" onClick={() => setChoosing(true)} className="text-sm text-muted underline underline-offset-4">Change request</button>
            </div>
            <p aria-live="polite" className="min-h-5 text-sm">
              {copy === "copied" && <span className="text-ok">Copied. Paste it into an email or the store&apos;s help form.</span>}
              {copy === "failed" && <span className="text-danger">Copy didn&apos;t work in this browser. Select the message text and copy it by hand.</span>}
            </p>
          </>
        )}
      </div>
    </dialog>
  );
}
