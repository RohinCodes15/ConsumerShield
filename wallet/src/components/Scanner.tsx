"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { todayIso } from "@/lib/dates";
import { readReceipt, UnreadableImageError, warmUpReader } from "@/lib/ocr";
import { DEFAULT_RETURN_DAYS, type Purchase } from "@/lib/purchases";
import { parseReceipt, scrubCardNumbers } from "@/lib/receipt";
import { checkName } from "@/lib/recallQueue";
import type { CheckResult } from "@/lib/recalls";
import { addPurchase } from "@/lib/store";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";
import { RecallCard } from "./RecallCard";
import { ReceiptForm, type ReceiptDraft } from "./ReceiptForm";

type Step =
  | { name: "start"; error?: string }
  | { name: "reading"; progress: number }
  | { name: "review" }
  | { name: "checking" }
  | { name: "results" };

interface Extra {
  removedLines: number;
  fuel: Purchase["fuel"];
  insurancePaid: number | null;
}

export const SAMPLES = [
  { file: "/samples/grocery.png", label: "Grocery" },
  { file: "/samples/dental.png", label: "Dental" },
  { file: "/samples/gas.png", label: "Gas" },
];

const newId = () => crypto.randomUUID();

export function Scanner() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>({ name: "start" });
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [extra, setExtra] = useState<Extra>({ removedLines: 0, fuel: null, insurancePaid: null });
  const [results, setResults] = useState<Record<string, CheckResult>>({});

  // Bring each new step into view: on a phone the top of a long step would be off-screen.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (step.name !== "reading") box.current?.scrollIntoView({ block: "start" });
  }, [step.name]);

  // Load the reader quietly once the page is idle, so the first scan starts sooner.
  useEffect(() => {
    const id = window.setTimeout(warmUpReader, 1500);
    return () => window.clearTimeout(id);
  }, []);

  async function scan(file: Blob) {
    if (file.type && !file.type.startsWith("image/")) {
      setStep({ name: "start", error: "That file isn't a photo. Choose a JPG or PNG picture of a receipt." });
      return;
    }
    setStep({ name: "reading", progress: 0 });
    try {
      const text = await readReceipt(file, (progress) => setStep({ name: "reading", progress }));
      const parsed = parseReceipt(text);
      setDraft({
        merchant: parsed.merchant,
        date: parsed.date ?? todayIso(),
        category: parsed.category,
        // Return windows matter for things you might take back, not for groceries, unless the receipt prints one.
        returnDays: parsed.returnDays ?? (parsed.category === "shopping" ? DEFAULT_RETURN_DAYS : 0),
        total: parsed.total,
        items: parsed.items.map((i) => ({ id: newId(), name: scrubCardNumbers(i.name), price: i.price })),
      });
      setExtra({ removedLines: parsed.removedLines, fuel: parsed.fuel, insurancePaid: parsed.insurancePaid });
      setResults({});
      setStep({ name: "review" });
    } catch (err) {
      setStep({
        name: "start",
        error: err instanceof UnreadableImageError
          ? "This photo couldn't be opened. Try a JPG or PNG, or take a new photo."
          : "The receipt reader didn't load. Check your connection and try again.",
      });
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function trySample(path: string) {
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error();
      await scan(await res.blob());
    } catch {
      setStep({ name: "start", error: "The sample receipt didn't load. Check your connection and try again." });
    }
  }

  const cleanItems = () => (draft ? draft.items.filter((i) => i.name.trim()) : []);

  async function checkRecalls() {
    if (!draft) return;
    const items = cleanItems();
    setDraft({ ...draft, items });
    setStep({ name: "checking" });
    const today = todayIso();
    const pairs = await Promise.all(items.map(async (i) => [i.id, await checkName(i.name, today)] as const));
    setResults(Object.fromEntries(pairs));
    setStep({ name: "results" });
  }

  function save() {
    if (!draft) return;
    const items = cleanItems();
    const checked = Object.keys(results).length > 0;
    const recalls = Object.fromEntries(items.map((i) => {
      const r = results[i.id];
      return [i.id, r?.status === "ok" ? r.matches : []];
    }));
    const info = CATEGORIES[draft.category];
    const total = draft.total ?? (items.reduce((s, i) => s + (i.price ?? 0), 0) || null);
    const purchase: Purchase = {
      id: newId(),
      merchant: draft.merchant.trim() || "Unknown store",
      purchasedOn: draft.date,
      category: draft.category,
      total,
      items,
      returnDays: info.recalls ? draft.returnDays : 0,
      recalls,
      // Not checked yet means the watcher on My receipts checks it straight away.
      checkedOn: checked || !info.recalls ? todayIso() : null,
      fuel: draft.category === "fuel" ? extra.fuel : null,
      insurancePaid: extra.insurancePaid,
      reimbursement: info.claimable ? { status: "to-submit", amount: total, updatedOn: todayIso() } : undefined,
    };
    addPurchase(purchase);
    router.push(`/app/receipts#${purchase.id}`);
  }

  const restart = () => { setDraft(null); setResults({}); setStep({ name: "start" }); };
  const checksRecalls = draft ? CATEGORIES[draft.category].recalls : false;

  return (
    <div ref={box} className="scroll-mt-20 rounded-2xl border border-line bg-canvas p-4 sm:p-8">
      {step.name === "start" && (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <p className="text-card">Scan a receipt</p>
            <p className="text-muted">Any receipt: groceries, a dentist bill, gas, a restaurant, parking. Flat, well-lit and straight works best.</p>
            <label className={`${buttonClass("primary", "lg")} w-full cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 sm:w-auto`}>
              <Icon name="scan" /> Scan a receipt
              <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) scan(f); }} />
            </label>
            <div>
              <p className="mb-2 text-sm text-muted">Or try a sample receipt:</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button key={s.file} type="button" onClick={() => trySample(s.file)} className={buttonClass("soft", "md")}>
                    {s.label}<span className="sr-only"> sample receipt</span>
                  </button>
                ))}
              </div>
            </div>
            {step.error && <p role="alert" className="text-sm text-danger">{step.error}</p>}
          </div>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Your photo stays on your device.</strong> <span className="text-muted">It&apos;s read right here in your browser and never uploaded.</span></span></li>
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Card numbers are ignored.</strong> <span className="text-muted">Card, payment and approval lines are removed before anything is shown or saved.</span></span></li>
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Only product names leave the device</strong><span className="text-muted">, to check them against the official CPSC and FDA recall lists.</span></span></li>
          </ul>
        </div>
      )}

      {step.name === "reading" && (
        <div className="mx-auto max-w-md py-10 text-center" role="status">
          <p className="text-lg">Reading your receipt…</p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full rounded-full bg-shield transition-[width] duration-300" style={{ width: `${Math.max(5, Math.round(step.progress * 100))}%` }} />
          </div>
          <p className="mt-3 text-sm text-muted">{step.progress === 0 ? "Getting the reader ready. The first scan takes a few seconds." : `${Math.round(step.progress * 100)}%`}</p>
        </div>
      )}

      {step.name === "review" && draft && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-card">Check what we read</h3>
            <p className="flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1 text-sm text-ok">
              <Icon name="shield-check" />
              {extra.removedLines > 0
                ? `${extra.removedLines} ${extra.removedLines === 1 ? "line" : "lines"} with card or payment details removed`
                : "No card details found"}
            </p>
          </div>
          <ReceiptForm draft={draft} onChange={setDraft} />
          {(extra.fuel || extra.insurancePaid !== null) && (
            <p className="text-sm text-muted">
              {extra.fuel && `Fuel: ${extra.fuel.gallons} gallons${extra.fuel.pricePerGallon ? ` at $${extra.fuel.pricePerGallon.toFixed(3)} a gallon` : ""}. `}
              {extra.insurancePaid !== null && `Insurance paid $${extra.insurancePaid.toFixed(2)}.`}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
            {checksRecalls ? (
              <>
                <button type="button" onClick={checkRecalls} disabled={cleanItems().length === 0} className={`${buttonClass("primary", "lg")} disabled:cursor-not-allowed disabled:opacity-50`}>
                  Check for recalls
                </button>
                <button type="button" onClick={save} className={buttonClass("soft", "lg")}>Save without checking</button>
              </>
            ) : (
              <button type="button" onClick={save} className={buttonClass("primary", "lg")}>Save receipt</button>
            )}
            <button type="button" onClick={restart} className="text-sm underline underline-offset-4">Scan a different receipt</button>
          </div>
        </div>
      )}

      {step.name === "checking" && (
        <div className="py-10 text-center" role="status">
          <p className="text-lg">Checking {draft?.items.length} items against official recall lists…</p>
          <p className="mt-2 text-sm text-muted">CPSC for household products, FDA for food.</p>
        </div>
      )}

      {step.name === "results" && draft && <Results draft={draft} results={results} onSave={save} onRestart={restart} />}
    </div>
  );
}

function Results({ draft, results, onSave, onRestart }: { draft: ReceiptDraft; results: Record<string, CheckResult>; onSave: () => void; onRestart: () => void }) {
  const found = draft.items.filter((i) => { const r = results[i.id]; return r?.status === "ok" && r.matches.length > 0; }).length;
  const failed = draft.items.filter((i) => results[i.id]?.status === "error").length;

  return (
    <div className="space-y-6" aria-live="polite">
      <div>
        <h3 className="text-card">{found === 0 ? "No recalls found" : `${found} ${found === 1 ? "item has" : "items have"} a possible recall`}</h3>
        <p className="mt-1 text-sm text-muted">
          Checked {draft.items.length} items from {draft.merchant} against CPSC and FDA recalls from the last two years.
          {failed > 0 && ` ${failed} couldn't be checked right now; they'll be checked again from My receipts.`}
        </p>
      </div>
      <ul className="space-y-3">
        {draft.items.map((item) => {
          const r = results[item.id];
          const matches = r?.status === "ok" ? r.matches : [];
          return (
            <li key={item.id} className="rounded-xl border border-line bg-white p-4">
              <p className="flex items-center justify-between gap-3">
                <span>{item.name}</span>
                {r?.status === "error" ? <span className="text-sm text-warn">Couldn&apos;t check</span>
                  : matches.length === 0 ? <span className="flex items-center gap-1.5 text-sm text-ok"><Icon name="check" /> No recalls</span>
                  : <span className="text-sm text-danger">Possible recall</span>}
              </p>
              {matches.length > 0 && <div className="mt-3 space-y-2">{matches.map((m) => <RecallCard key={m.id} recall={m} />)}</div>}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button type="button" onClick={onSave} className={buttonClass("primary", "lg")}>Save and keep watching</button>
        <button type="button" onClick={onRestart} className="text-sm underline underline-offset-4">Scan another receipt</button>
      </div>
      <p className="text-xs text-muted">Saved receipts are checked again each day you open My receipts, so you hear about new recalls too.</p>
    </div>
  );
}
