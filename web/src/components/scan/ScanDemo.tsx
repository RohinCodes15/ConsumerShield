"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { deriveAlerts } from "@/lib/alerts";
import { addDays, addMonths, formatDay, formatMoney, todayIso } from "@/lib/dates";
import { SAMPLE_RECEIPTS, purchaseFromSample } from "@/lib/purchases";
import { addPurchase } from "@/lib/store";
import { Icon } from "@/components/ui/Icon";

type Phase = "idle" | "scanning" | "done";

const SCAN_MS = 1900;
const SCAN_MS_REDUCED = 300;
const RECEIPT_HEIGHT = 280;
const ACCEPTED_TYPES = "image/*,application/pdf";

const primaryBtn = "inline-flex h-[51px] items-center justify-center gap-2 rounded-md bg-shield px-5 text-base text-white transition-colors duration-300 ease-ramp hover:bg-shield-hover";

/** The first-30-seconds experience: scan a receipt, see what it unlocks, save it. No real OCR runs. */
export function ScanDemo() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const sample = SAMPLE_RECEIPTS[sampleIndex % SAMPLE_RECEIPTS.length];

  useEffect(() => {
    if (phase !== "scanning") return;
    const timer = window.setTimeout(() => setPhase("done"), reduce ? SCAN_MS_REDUCED : SCAN_MS);
    return () => window.clearTimeout(timer);
  }, [phase, reduce]);

  const startSample = () => {
    setFileName(null);
    setFileError(null);
    setPhase("scanning");
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      setFileError("That file type isn't supported. Choose a photo or a PDF of a receipt.");
      return;
    }
    setFileError(null);
    setFileName(file.name);
    setPhase("scanning");
  };

  const scanAnother = () => {
    setSampleIndex((i) => i + 1);
    setFileName(null);
    setPhase("idle");
    if (fileInput.current) fileInput.current.value = "";
  };

  const save = () => {
    const purchase = purchaseFromSample(sample, todayIso(), crypto.randomUUID(), fileName ? "uploaded-demo" : "sample-scan");
    addPurchase(purchase);
    router.push("/app");
  };

  const preview = phase === "done" ? purchaseFromSample(sample, todayIso(), "preview", "sample-scan") : null;
  const topAlert = preview ? deriveAlerts([preview], todayIso())[0] : undefined;

  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-canvas p-4 sm:p-6 lg:grid-cols-[1fr_1.05fr] lg:gap-8">
      <div
        className="relative overflow-hidden rounded-xl border border-line bg-white p-5 shadow-sm"
        style={{ height: RECEIPT_HEIGHT, ["--scan-height" as string]: `${RECEIPT_HEIGHT}px` }}
      >
        <p className="text-lg">{sample.merchant}</p>
        <p className="mt-1 text-xs text-muted">Sample receipt, made up for this demo</p>
        <ul className="mt-6 space-y-3 border-t border-dashed border-line-strong pt-4 text-sm">
          {sample.lines.map((l) => (
            <li key={l.name} className="flex justify-between gap-4"><span>{l.name}</span><span className="tabular text-muted">{l.amount === 0 ? "Included" : formatMoney(l.amount)}</span></li>
          ))}
        </ul>
        <p className="mt-6 flex justify-between border-t border-dashed border-line-strong pt-4 text-sm">
          <span>Total</span><span className="tabular">{formatMoney(sample.price)}</span>
        </p>
        {phase === "scanning" && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 animate-scan border-b-2 border-shield bg-gradient-to-b from-transparent via-shield/25 to-shield/50" />
        )}
      </div>

      <div className="flex flex-col justify-center">
        <div aria-live="polite" className="min-h-[1.5rem] text-sm text-muted">
          {phase === "scanning" && (fileName ? `Reading ${fileName}…` : "Reading the receipt…")}
        </div>
        {phase === "scanning" && (
          <div aria-hidden="true" className="mt-3 space-y-3 motion-safe:animate-pulse-dot">
            {["w-48", "w-32", "w-24", "w-40", "w-36"].map((w) => <div key={w} className={`h-4 rounded bg-line ${w}`} />)}
          </div>
        )}

        {phase === "idle" && (
          <div className="space-y-4">
            <button type="button" onClick={startSample} className={`${primaryBtn} w-full sm:w-auto`}>
              <Icon name="scan" /> Scan a sample receipt
            </button>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink has-[:focus-visible]:outline-2">
                <Icon name="upload" /> or choose a photo
                <input ref={fileInput} type="file" accept={ACCEPTED_TYPES} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
              {fileError && <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p>}
            </div>
            <p className="max-w-sm text-[13px] text-muted">Demo mode: your file is not read or uploaded. We show a made-up receipt so you can see how it works.</p>
          </div>
        )}

        {preview && (
          <div className="space-y-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted">Item</dt><dd>{preview.item}</dd>
              <dt className="text-muted">Store</dt><dd>{preview.merchant}</dd>
              <dt className="text-muted">Paid</dt><dd className="tabular">{formatMoney(preview.price)}</dd>
              <dt className="text-muted">Return by</dt><dd>{formatDay(addDays(preview.purchasedOn, preview.returnDays))}</dd>
              <dt className="text-muted">Warranty to</dt><dd>{formatDay(addMonths(preview.purchasedOn, preview.warrantyMonths))}</dd>
            </dl>
            {topAlert && (
              <p className="flex items-start gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn">
                <Icon name="clock" /> <span>{topAlert.title}</span>
              </p>
            )}
            <p className="text-xs text-muted">Dates use sample store terms. Real return and warranty terms vary by store.</p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={save} className={primaryBtn}>Save to my dashboard</button>
              <button type="button" onClick={scanAnother} className="text-sm underline underline-offset-4">Scan another</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
