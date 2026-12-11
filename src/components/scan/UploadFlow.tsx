"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { checkProtection, extractFile } from "@/lib/intel/client";
import { purchasesFromProtection } from "@/lib/intel/save";
import type { ProtectionResponse } from "@/lib/intel/claims";
import type { ReceiptDraft, VerifiedReceipt } from "@/lib/intel/schema";
import { addPurchase, usePurchases } from "@/lib/store";
import { ReceiptReview } from "./ReceiptReview";
import { ProtectionResults } from "./ProtectionResults";
import { Icon } from "@/components/ui/Icon";

type State =
  | { phase: "reading" }
  | { phase: "review"; draft: ReceiptDraft; notice?: string }
  | { phase: "checking"; draft: ReceiptDraft; receipt: VerifiedReceipt }
  | { phase: "results"; draft: ReceiptDraft; receipt: VerifiedReceipt; result: ProtectionResponse }
  | { phase: "error"; message: string };

const manualDraft = (): ReceiptDraft => ({
  merchant: null, purchaseDate: null, items: [], subtotalCents: null, taxCents: null, discountCents: null, totalCents: null, printedReturnDays: null,
  confidence: { merchant: 1, purchaseDate: 1, items: 1, totals: 1, overall: 1 }, issues: [], extractor: "manual",
});

const RECEIPT_HEIGHT = 280;

interface Props { readonly file: File; readonly consentToHostedAi: boolean; readonly onReset: () => void }

/** The real pipeline: upload, read, confirm, check, save. Sample receipts never come through here. */
export function UploadFlow({ file, consentToHostedAi, onReset }: Props) {
  const router = useRouter();
  const { purchases } = usePurchases();
  const [state, setState] = useState<State>({ phase: "reading" });
  const heading = useRef<HTMLHeadingElement>(null);

  const previewUrl = useMemo(() => (file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  useEffect(() => {
    let cancelled = false;
    extractFile(file, consentToHostedAi).then((res) => {
      if (cancelled) return;
      setState(res.ok ? { phase: "review", draft: res.data.draft } : { phase: "error", message: res.message });
    });
    return () => { cancelled = true; };
  }, [file, consentToHostedAi]);

  useEffect(() => { heading.current?.focus(); }, [state.phase]);

  const runCheck = async (draft: ReceiptDraft, receipt: VerifiedReceipt) => {
    setState({ phase: "checking", draft, receipt });
    const res = await checkProtection(receipt);
    // On failure, reopen review with the user's corrections, not the original extraction.
    const corrected: ReceiptDraft = { ...draft, merchant: receipt.merchant, purchaseDate: receipt.purchaseDate, items: receipt.items, totalCents: receipt.totalCents };
    setState(res.ok ? { phase: "results", draft, receipt, result: res.data } : { phase: "review", draft: corrected, notice: res.message });
  };

  const save = (receipt: VerifiedReceipt, result: ProtectionResponse) => {
    for (const p of purchasesFromProtection(receipt, result, () => crypto.randomUUID())) addPurchase(p);
    router.push("/app");
  };

  const title = { reading: "Reading your receipt…", review: "Review", checking: "Checking official sources…", results: "Results", error: "We couldn't read that file" }[state.phase];

  return (
    <div className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-live="polite">
      <h3 ref={heading} tabIndex={-1} className="sr-only">{title}</h3>

      {state.phase === "reading" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          <div className="relative flex items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-3" style={{ height: RECEIPT_HEIGHT, ["--scan-height" as string]: `${RECEIPT_HEIGHT}px` }}>
            {previewUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={previewUrl} alt="Preview of the receipt you uploaded" className="max-h-full max-w-full object-contain" />
              : <p className="flex items-center gap-2 text-muted"><Icon name="receipt" /> {file.name}</p>}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 animate-scan border-b-2 border-shield bg-gradient-to-b from-transparent via-shield/25 to-shield/50" />
          </div>
          <div className="flex flex-col justify-center gap-3">
            <p className="text-base">Reading your receipt…</p>
            <p className="text-sm text-muted">This runs on the server and usually takes a few seconds. The file is not saved.</p>
          </div>
        </div>
      )}

      {state.phase === "error" && (
        <div className="space-y-4">
          <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">{state.message}</p>
          <div className="flex flex-wrap gap-4">
            <button type="button" onClick={onReset} className="inline-flex h-[43px] items-center rounded-md bg-shield px-4 text-white hover:bg-shield-hover">Try another file</button>
            <button type="button" onClick={() => setState({ phase: "review", draft: manualDraft() })} className="text-sm underline underline-offset-4">Enter the details by hand</button>
          </div>
        </div>
      )}

      {(state.phase === "review" || state.phase === "checking") && (
        <>
          {state.phase === "review" && state.notice && <p role="alert" className="mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">{state.notice}</p>}
          <ReceiptReview draft={state.draft} saved={purchases} busy={state.phase === "checking"} onCancel={onReset} onConfirm={(r) => runCheck(state.draft, r)} />
        </>
      )}

      {state.phase === "results" && (
        <ProtectionResults result={state.result} onSave={() => save(state.receipt, state.result)} onRetry={() => runCheck(state.draft, state.receipt)} onRestart={onReset} />
      )}
    </div>
  );
}
