"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, addMonths, formatDay, formatMoney, todayIso } from "@/lib/dates";
import { SAMPLE_RECEIPTS, purchaseFromSample } from "@/lib/purchases";
import { addPurchase } from "@/lib/store";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";

type Phase = "idle" | "scanning" | "done";

const SCAN_MS = 1900;
const SCAN_MS_REDUCED = 300;
const RECEIPT_HEIGHT = 280;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The demo scan: "read" a made-up receipt, show the dates it unlocks, save it.
 * No real OCR runs. An uploaded file is never opened or sent.
 */
export function ScanDemo() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const sample = SAMPLE_RECEIPTS[sampleIndex % SAMPLE_RECEIPTS.length];

  useEffect(() => {
    if (phase !== "scanning") return;
    const timer = window.setTimeout(() => setPhase("done"), prefersReducedMotion() ? SCAN_MS_REDUCED : SCAN_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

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
    addPurchase(purchaseFromSample(sample, todayIso(), crypto.randomUUID(), fileName ? "uploaded-demo" : "sample-scan"));
    router.push("/app");
  };

  const scanning = phase === "scanning";
  const today = phase === "done" ? todayIso() : null;

  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-canvas p-4 sm:p-6 lg:grid-cols-2 lg:gap-10">
      {/* The receipt */}
      <div
        className="relative overflow-hidden rounded-xl border border-line bg-white p-5 shadow-sm"
        style={{ height: RECEIPT_HEIGHT, ["--scan-height" as string]: `${RECEIPT_HEIGHT}px` }}
      >
        <p className="text-lg">{sample.merchant}</p>
        <p className="mt-1 text-xs text-muted">Sample receipt, made up for this demo</p>
        <ul className="mt-6 space-y-3 border-t border-dashed border-line-strong pt-4 text-sm">
          {sample.lines.map((l, i) => (
            <li key={l.name} className={`-mx-2 flex justify-between gap-4 rounded px-2 py-0.5 ${scanning ? "animate-row-read" : ""}`}
              style={scanning ? { animationDelay: `${0.5 + i * 0.35}s` } : undefined}>
              <span>{l.name}</span>
              <span className="tabular text-muted">{l.amount === 0 ? "Included" : formatMoney(l.amount)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex justify-between border-t border-dashed border-line-strong pt-4 text-sm">
          <span>Total</span><span className="tabular">{formatMoney(sample.price)}</span>
        </p>
        {scanning && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 animate-scan border-b-2 border-shield bg-gradient-to-b from-transparent via-shield/25 to-shield/50" />
        )}
      </div>

      {/* What happens next */}
      <div className="flex flex-col justify-center">
        <p aria-live="polite" className="min-h-6 text-sm text-muted">
          {scanning && (fileName ? `Reading ${fileName}…` : "Reading the receipt…")}
        </p>

        {phase === "idle" && (
          <div className="space-y-4">
            <p className="text-xl">Try it: scan a sample receipt.</p>
            <button type="button" onClick={startSample} className={`${buttonClass("primary", "lg")} w-full sm:w-auto`}>
              <Icon name="scan" /> Scan a sample receipt
            </button>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink has-[:focus-visible]:outline-2">
                <Icon name="upload" /> or use your own photo
                <input ref={fileInput} type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
              {fileError && <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p>}
            </div>
            <p className="max-w-sm text-[13px] text-muted">Demo mode: your file is not read or uploaded. We show a made-up receipt so you can see how it works.</p>
          </div>
        )}

        {today && (
          <div className="space-y-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {[
                ["Item", sample.item],
                ["Store", sample.merchant],
                ["Paid", formatMoney(sample.price)],
                ["Return by", formatDay(addDays(today, sample.returnDays))],
                ["Warranty to", formatDay(addMonths(today, sample.warrantyMonths))],
              ].map(([label, value], i) => (
                <div key={label} className="col-span-2 grid animate-field-in grid-cols-subgrid" style={{ animationDelay: `${i * 90}ms` }}>
                  <dt className="text-muted">{label}</dt><dd className="tabular">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="flex animate-field-in items-center gap-2 rounded-lg bg-shield-soft p-3 text-sm text-shield" style={{ animationDelay: "480ms" }}>
              <Icon name="clock" /> You have {sample.returnDays} days to return it. We&apos;ll remind you before then.
            </p>
            <p className="text-xs text-muted">Dates use sample store terms. Real return and warranty terms vary by store.</p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={save} className={buttonClass("primary", "lg")}>Save to my dashboard</button>
              <button type="button" onClick={scanAnother} className="text-sm underline underline-offset-4">Scan another</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
