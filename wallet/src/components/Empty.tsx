"use client";

import Link from "next/link";
import { todayIso } from "@/lib/dates";
import { exampleHistory } from "@/lib/examples";
import { addExamples, removeExamples, usePurchases } from "@/lib/store";
import { buttonClass } from "./Button";

/** Shown when nothing is saved: scan a receipt, or look around with example receipts. */
export function EmptyState({ title = "No receipts yet", text }: { title?: string; text?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
      <h1 className="text-h2-md">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">
        {text ?? "Scan any receipt to start. Or load three months of example receipts to see what ConsumerShield does with them."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/#scan" className={buttonClass("primary", "lg")}>Scan a receipt</Link>
        <button type="button" onClick={() => addExamples(exampleHistory(todayIso()))} className={buttonClass("soft", "lg")}>Load example receipts</button>
      </div>
    </div>
  );
}

/** A reminder that example receipts are mixed in, with a way to remove them. */
export function ExampleBanner() {
  const { purchases } = usePurchases();
  if (!purchases.some((p) => p.example)) return null;
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-canvas p-3 text-sm">
      <p><strong className="font-normal">Example receipts are loaded.</strong> <span className="text-muted">They&apos;re made up, apart from two real recalls.</span></p>
      <button type="button" onClick={removeExamples} className="underline underline-offset-4">Remove examples</button>
    </div>
  );
}
