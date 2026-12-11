"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { deriveAlerts } from "@/lib/alerts";
import { addDays, addMonths, formatDay, formatMoney, todayIso } from "@/lib/dates";
import { SAMPLE_RECEIPTS, purchaseFromSample } from "@/lib/purchases";
import { addPurchase } from "@/lib/store";
import { hostedAiAvailable } from "@/lib/intel/client";
import { Icon } from "@/components/ui/Icon";
import { UploadFlow } from "./UploadFlow";

type Phase = "idle" | "scanning" | "done";

const SCAN_MS = 1900;
const SCAN_MS_REDUCED = 300;
const RECEIPT_HEIGHT = 280;
const ACCEPTED_TYPES = "image/*,application/pdf";

const primaryBtn = "inline-flex h-[51px] items-center justify-center gap-2 rounded-md bg-shield px-5 text-base text-white transition-[color,background-color,transform] duration-300 ease-ramp active:scale-[0.98] hover:bg-shield-hover";

// Each receipt line lights up as the scan sweep passes it (skipped under reduced motion).
const readClass = (phase: Phase, reduce: boolean | null) => (phase === "scanning" && !reduce ? "animate-row-read" : "");
const readStyle = (phase: Phase, delaySeconds: number) => (phase === "scanning" ? { animationDelay: `${delaySeconds}s` } : undefined);

/** The first-30-seconds experience: a labelled sample scan, or a real upload through UploadFlow. */
export function ScanDemo() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [upload, setUpload] = useState<File | null>(null);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiConsent, setAiConsent] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const sample = SAMPLE_RECEIPTS[sampleIndex % SAMPLE_RECEIPTS.length];

  useEffect(() => { hostedAiAvailable().then(setAiAvailable); }, []);

  useEffect(() => {
    if (phase !== "scanning") return;
    const timer = window.setTimeout(() => setPhase("done"), reduce ? SCAN_MS_REDUCED : SCAN_MS);
    return () => window.clearTimeout(timer);
  }, [phase, reduce]);

  const startSample = () => {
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
    setUpload(file);
  };

  const resetUpload = () => {
    setUpload(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const scanAnother = () => {
    setSampleIndex((i) => i + 1);
    setPhase("idle");
    if (fileInput.current) fileInput.current.value = "";
  };

  const save = () => {
    const purchase = purchaseFromSample(sample, todayIso(), crypto.randomUUID(), "sample-scan");
    addPurchase(purchase);
    router.push("/app");
  };

  const preview = phase === "done" ? purchaseFromSample(sample, todayIso(), "preview", "sample-scan") : null;
  const topAlert = preview ? deriveAlerts([preview], todayIso())[0] : undefined;

  if (upload) return <UploadFlow file={upload} consentToHostedAi={aiConsent} onReset={resetUpload} />;

  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-canvas p-4 sm:p-6 lg:grid-cols-[1fr_1.05fr] lg:gap-8">
      <div
        className="relative overflow-hidden rounded-xl border border-line bg-white p-5 shadow-sm"
        style={{ height: RECEIPT_HEIGHT, ["--scan-height" as string]: `${RECEIPT_HEIGHT}px` }}
      >
        <p className="text-lg">{sample.merchant}</p>
        <p className="mt-1 text-xs text-muted">Sample receipt, made up for this demo</p>
        <ul className="mt-6 space-y-3 border-t border-dashed border-line-strong pt-4 text-sm">
          {sample.lines.map((l, i) => (
            <li key={l.name} className={`-mx-2 flex justify-between gap-4 rounded px-2 py-0.5 ${readClass(phase, reduce)}`} style={readStyle(phase, 0.5 + i * 0.35)}><span>{l.name}</span><span className="tabular text-muted">{l.amount === 0 ? "Included" : formatMoney(l.amount)}</span></li>
          ))}
        </ul>
        <p className={`-mx-2 mt-6 flex justify-between rounded border-t border-dashed border-line-strong px-2 pt-4 text-sm ${readClass(phase, reduce)}`} style={readStyle(phase, 0.5 + sample.lines.length * 0.35)}>
          <span>Total</span><span className="tabular">{formatMoney(sample.price)}</span>
        </p>
        {phase === "scanning" && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 animate-scan border-b-2 border-shield bg-gradient-to-b from-transparent via-shield/25 to-shield/50" />
        )}
      </div>

      <div className="flex flex-col justify-center">
        <div aria-live="polite" className="min-h-[1.5rem] text-sm text-muted">
          {phase === "scanning" && "Reading the sample receipt…"}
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
                <Icon name="upload" /> Upload your receipt (JPG, PNG or PDF)
                <input ref={fileInput} type="file" accept={ACCEPTED_TYPES} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
              {fileError && <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p>}
            </div>
            {aiAvailable && (
              <label className="flex max-w-sm items-start gap-2 text-[13px] text-muted">
                <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-0.5" />
                <span>Use Claude (Anthropic) to read my next upload. The file is sent to Anthropic. Otherwise it is read on this app&apos;s server.</span>
              </label>
            )}
            {aiAvailable === false && <p className="max-w-sm text-[13px] text-muted">Claude reading is not set up on this server. Uploads use built-in text recognition, so check every field.</p>}
            <p className="max-w-sm text-[13px] text-muted">Your upload is read once on the server and never saved. The sample receipt is made up.</p>
          </div>
        )}

        {preview && (
          <div className="space-y-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {[
                ["Item", preview.item],
                ["Store", preview.merchant],
                ["Paid", formatMoney(preview.price)],
                ["Return by", formatDay(addDays(preview.purchasedOn, preview.returnDays))],
                ["Warranty to", formatDay(addMonths(preview.purchasedOn, preview.warrantyMonths))],
              ].map(([label, value], i) => (
                <div key={label} className="col-span-2 grid grid-cols-subgrid animate-field-in" style={{ animationDelay: `${i * 90}ms` }}>
                  <dt className="text-muted">{label}</dt><dd className={label === "Paid" ? "tabular" : undefined}>{value}</dd>
                </div>
              ))}
            </dl>
            {topAlert && (
              <p className="flex animate-field-in items-start gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn" style={{ animationDelay: "480ms" }}>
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
