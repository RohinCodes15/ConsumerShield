"use client";

import { useEffect, useRef, useState } from "react";
import type { Alert } from "@/lib/alerts";
import { REASON_LABEL, draftClaim } from "@/lib/claim";
import { todayIso } from "@/lib/dates";
import type { ClaimReason, Purchase } from "@/lib/purchases";
import { setClaim } from "@/lib/store";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";
import { RecallCard } from "./RecallCard";

type CopyState = "idle" | "copied" | "failed";

/** What to do about an alert: safety steps for a recall, and a message for the store. Nothing is sent for the user. */
export function ClaimSheet({ purchase, alert, onClose }: { purchase: Purchase; alert: Alert; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reason: ClaimReason = alert.kind === "recall" ? "recall" : "return";
  const [itemId, setItemId] = useState(alert.itemId);
  const item = purchase.items.find((i) => i.id === itemId) ?? purchase.items[0];
  const draft = draftClaim(purchase, item, reason, alert.recall);
  const [message, setMessage] = useState(draft.body);
  const [copy, setCopy] = useState<CopyState>("idle");
  const sent = purchase.claim?.sent === true && purchase.claim.itemId === item.id && purchase.claim.reason === reason;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  const claim = (sentNow: boolean) =>
    setClaim(purchase.id, { itemId: item.id, reason, startedOn: purchase.claim?.startedOn ?? todayIso(), sent: sentNow });

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(`${draft.subject}\n\n${message}`);
      setCopy("copied");
      if (!sent) claim(false);
    } catch {
      setCopy("failed");
    }
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="claim-title"
      className="m-auto max-h-[calc(100dvh-24px)] w-[min(640px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40">
      <div className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
        <div>
          <h2 id="claim-title" className="text-xl">{alert.kind === "recall" ? "Possible recall" : REASON_LABEL.return}</h2>
          <p className="mt-1 text-sm text-muted">{item.name} from {purchase.merchant}</p>
        </div>
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-md px-2 py-1 text-sm hover:bg-canvas">Close</button>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {alert.recall && (
          <>
            {(purchase.recalls[item.id] ?? [alert.recall]).map((r) => <RecallCard key={r.id} recall={r} />)}
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Stop using it until you know whether yours is affected.</li>
              <li>Compare the brand, model or lot number on your product with the official notice.</li>
              <li>If it matches, follow the notice, or send the store the message below.</li>
            </ol>
          </>
        )}

        {reason === "return" && purchase.items.length > 1 && (
          <label className="block text-sm"><span className="mb-1 block text-muted">Which item?</span>
            <select value={item.id} onChange={(e) => { setItemId(e.target.value); setMessage(draftClaim(purchase, purchase.items.find((i) => i.id === e.target.value) ?? item, "return").body); setCopy("idle"); }}
              className="h-10 w-full rounded-md border border-line-strong bg-white px-3">
              {purchase.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
        )}

        <div>
          <label htmlFor="claim-message" className="mb-2 block text-sm text-muted">Message for the store. Edit it if you like.</label>
          <textarea id="claim-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={8}
            className="w-full resize-y rounded-lg border border-line bg-canvas p-3 text-sm leading-6" />
        </div>
        <div>
          <p className="mb-2 text-sm text-muted">Have these ready</p>
          <ul className="space-y-1.5 text-sm">
            {draft.bring.map((b) => <li key={b} className="flex items-start gap-2"><span className="mt-0.5 text-shield"><Icon name="check" /></span>{b}</li>)}
          </ul>
        </div>
        <p className="rounded-lg bg-canvas p-3 text-xs text-muted">ConsumerShield doesn&apos;t contact the store for you. Copy this message and send it yourself. Outcomes depend on the store and the recall.</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <button type="button" onClick={copyMessage} className={buttonClass("primary", "md")}><Icon name="copy" /> Copy message</button>
          {sent
            ? <span className="inline-flex items-center gap-1.5 text-sm text-ok"><Icon name="check" /> Marked as sent</span>
            : <button type="button" onClick={() => claim(true)} className="text-sm underline underline-offset-4">Mark as sent</button>}
        </div>
        <p aria-live="polite" className="min-h-5 text-sm">
          {copy === "copied" && <span className="text-ok">Copied. Paste it into an email or the store&apos;s help form.</span>}
          {copy === "failed" && <span className="text-danger">Copy didn&apos;t work in this browser. Select the message and copy it by hand.</span>}
        </p>
      </div>
    </dialog>
  );
}
