"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { checkProtection } from "@/lib/intel/client";
import { purchasesFromProtection } from "@/lib/intel/save";
import type { ProtectionResponse } from "@/lib/intel/claims";
import type { ApiResult, ReceiptDraft, VerifiedReceipt } from "@/lib/intel/schema";
import type { Next } from "@/lib/handoff";
import { addPurchase, usePurchases } from "@/lib/store";
import { ReceiptReview } from "../ReceiptReview";
import { ProtectionResults } from "../ProtectionResults";
import { ExtractionChips } from "./ExtractionChips";
import { ProtectionBranches } from "./ProtectionBranches";
import { ProtectionCards } from "./ProtectionCards";
import { ScanSheet } from "./ScanSheet";
import { ShieldMark } from "./ShieldMark";
import { completion, summarize } from "./outcomes";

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

const TITLES = { reading: "Reading your receipt…", review: "Review", checking: "Checking official sources…", results: "Results", error: "We couldn't read that file" } as const;
const ENTER = { type: "spring", stiffness: 190, damping: 24 } as const;

/** Real wait time since this mounted. The server reports no progress, so no percentage is shown. */
function Elapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setSeconds((s) => s + 1), 1000); return () => window.clearInterval(t); }, []);
  return <p aria-live="off" className="tabular text-sm text-muted">{seconds}s elapsed</p>;
}

interface Props {
  readonly file: File;
  readonly extract: (file: File, signal: AbortSignal) => Promise<ApiResult<{ draft: ReceiptDraft }>>;
  readonly onReset: () => void;
}

/** Receipt to claim: read, review, check, save. The scanner visuals follow these server phases and nothing else. */
export function ScannerFlow({ file, extract, onReset }: Props) {
  const router = useRouter();
  const { purchases } = usePurchases();
  const [state, setState] = useState<State>({ phase: "reading" });
  const heading = useRef<HTMLHeadingElement>(null);

  // A data URL needs no revoking, so StrictMode's mount, cleanup, mount cycle cannot leave a dead blob URL behind.
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setPreview({ file, url: reader.result }); };
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);
  const previewUrl = preview?.file === file ? preview.url : null;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    extract(file, controller.signal).then((res) => {
      if (cancelled) return;
      setState(res.ok ? { phase: "review", draft: res.data.draft } : { phase: "error", message: res.message });
    });
    return () => { cancelled = true; controller.abort(); };
  }, [file, extract]);

  useEffect(() => { heading.current?.focus(); }, [state.phase]);

  const runCheck = async (draft: ReceiptDraft, receipt: VerifiedReceipt) => {
    setState({ phase: "checking", draft, receipt });
    const res = await checkProtection(receipt);
    // On failure, reopen review with the user's corrections, not the original extraction.
    const corrected: ReceiptDraft = { ...draft, merchant: receipt.merchant, purchaseDate: receipt.purchaseDate, items: receipt.items, totalCents: receipt.totalCents };
    setState(res.ok ? { phase: "results", draft, receipt, result: res.data } : { phase: "review", draft: corrected, notice: res.message });
  };

  const save = (receipt: VerifiedReceipt, result: ProtectionResponse, next?: Next) => {
    const saved = purchasesFromProtection(receipt, result, () => crypto.randomUUID());
    for (const p of saved) addPurchase(p);
    // The receipt id tells the dashboard which scan to open. It is a random id, not receipt content.
    const receiptId = saved[0]?.receiptId;
    router.push(receiptId ? `/app?saved=${encodeURIComponent(receiptId)}${next ? `&next=${next}` : ""}` : "/app");
  };

  const outcomes = useMemo(() => (state.phase === "results" ? summarize(state.result) : null), [state]);
  const done = completion(outcomes ?? []);
  const checking = state.phase === "checking";

  return (
    <div className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-live="polite">
      <h3 ref={heading} tabIndex={-1} className="sr-only">{TITLES[state.phase]}</h3>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-8">
        <div className="self-start lg:sticky lg:top-24">
          <ScanSheet fileName={file.name} previewUrl={previewUrl} scanning={state.phase === "reading"} done={state.phase === "review" || state.phase === "checking" || (state.phase === "results" && !done.gaps)} />
        </div>

        <div className="min-w-0">
          {state.phase === "reading" && (
            <div className="flex h-full flex-col justify-center gap-3">
              <ShieldMark size={48} working />
              <p className="text-base">Reading your receipt…</p>
              <p className="text-sm text-muted">This runs on the server and usually takes a few seconds. The file is not saved.</p>
              <Elapsed />
              <button type="button" onClick={onReset} className="self-start text-sm underline underline-offset-4">Cancel</button>
            </div>
          )}

          {state.phase === "error" && (
            <div className="space-y-4">
              <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">{state.message}</p>
              <div className="flex flex-wrap gap-4">
                <button type="button" onClick={onReset} className="inline-flex h-[43px] items-center rounded-md bg-lime px-4 text-ink hover:bg-lime-hover">Try another file</button>
                <button type="button" onClick={() => setState({ phase: "review", draft: manualDraft() })} className="text-sm underline underline-offset-4">Enter the details by hand</button>
              </div>
            </div>
          )}

          {(state.phase === "review" || checking) && (
            <>
              {checking && (
                <div className="mb-6">
                  <ProtectionBranches outcomes={null} caption={<><p className="text-sm text-muted">Checking official sources…</p><Elapsed /></>} />
                </div>
              )}
              {state.phase === "review" && state.notice && <p role="alert" className="mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">{state.notice}</p>}
              {state.phase === "review" && state.draft.extractor !== "manual" && <ExtractionChips draft={state.draft} />}
              <motion.div initial={{ opacity: 0, x: -36, scale: 0.97 }} animate={{ opacity: checking ? 0.45 : 1, x: 0, scale: 1 }} transition={ENTER} inert={checking}>
                <ReceiptReview draft={state.draft} saved={purchases} busy={checking} onCancel={onReset} onConfirm={(r) => runCheck(state.draft, r)} />
              </motion.div>
            </>
          )}

          {state.phase === "results" && outcomes && (
            <div className="space-y-6">
              <div>
                <ProtectionBranches outcomes={outcomes} gaps={done.gaps} title={done.title} caption={<><p className="text-sm">{done.title}</p><p className="text-xs text-muted">{done.note}</p></>} />
              </div>
              <ProtectionCards outcomes={outcomes} claims={state.result.claims} />
              <ProtectionResults result={state.result} canClaim={state.result.claims.some((c) => c.kind !== "recall")} onSave={(next) => save(state.receipt, state.result, next)} onRetry={() => runCheck(state.draft, state.receipt)} onRestart={onReset} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
