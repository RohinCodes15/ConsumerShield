"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { todayIso } from "@/lib/dates";
import { readReceipt, UnreadableImageError, warmUpReader } from "@/lib/ocr";
import { DEFAULT_RETURN_DAYS, type Item, type Purchase } from "@/lib/purchases";
import { parseReceipt, scrubCardNumbers } from "@/lib/receipt";
import { checkItem, type CheckResult } from "@/lib/recalls";
import { addPurchase } from "@/lib/store";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";
import { RecallCard } from "./RecallCard";

type Step =
  | { name: "start"; error?: string }
  | { name: "reading"; progress: number }
  | { name: "review" }
  | { name: "checking" }
  | { name: "results" };

interface Draft {
  merchant: string;
  date: string;
  returnDays: number;
  items: Item[];
  removedLines: number;
}

const newId = () => crypto.randomUUID();
const input = "h-10 rounded-md border border-line-strong bg-white px-3 text-sm focus:border-ink focus:outline-none";
const field = `${input} w-full`;

export function Scanner() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ name: "start" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [results, setResults] = useState<Record<string, CheckResult>>({});

  // Bring each new step into view: results can be long, and on a phone the top would be off-screen.
  const box = useRef<HTMLDivElement>(null);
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
        returnDays: parsed.returnDays ?? DEFAULT_RETURN_DAYS,
        items: parsed.items.map((i) => ({ id: newId(), name: scrubCardNumbers(i.name), price: i.price })),
        removedLines: parsed.removedLines,
      });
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

  async function trySample() {
    try {
      const res = await fetch("/sample-receipt.png");
      await scan(await res.blob());
    } catch {
      setStep({ name: "start", error: "The sample receipt didn't load. Check your connection and try again." });
    }
  }

  async function checkRecalls() {
    if (!draft) return;
    const items = draft.items.filter((i) => i.name.trim());
    setDraft({ ...draft, items });
    setStep({ name: "checking" });
    const today = todayIso();
    const pairs = await Promise.all(items.map(async (i) => [i.id, await checkItem(i.name, today)] as const));
    setResults(Object.fromEntries(pairs));
    setStep({ name: "results" });
  }

  function save() {
    if (!draft) return;
    const recalls = Object.fromEntries(
      Object.entries(results).map(([id, r]) => [id, r.status === "ok" ? r.matches : []]),
    );
    const purchase: Purchase = {
      id: newId(),
      merchant: draft.merchant.trim() || "Unknown store",
      purchasedOn: draft.date,
      total: draft.items.reduce((sum, i) => sum + (i.price ?? 0), 0) || null,
      items: draft.items,
      returnDays: draft.returnDays,
      recalls,
      checkedOn: todayIso(),
    };
    addPurchase(purchase);
    router.push("/app");
  }

  const restart = () => { setDraft(null); setResults({}); setStep({ name: "start" }); };

  return (
    <div ref={box} className="scroll-mt-20 rounded-2xl border border-line bg-canvas p-4 sm:p-8">
      {step.name === "start" && (
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <p className="text-card">Scan a receipt</p>
            <p className="text-muted">Take a photo of a paper receipt, or choose one from your photos. Flat, well-lit and straight works best.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className={`${buttonClass("primary", "lg")} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2`}>
                <Icon name="scan" /> Scan a receipt
                <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) scan(f); }} />
              </label>
              <button type="button" onClick={trySample} className={buttonClass("soft", "lg")}>Try a sample receipt</button>
            </div>
            {step.error && <p role="alert" className="text-sm text-danger">{step.error}</p>}
          </div>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Your photo stays on your device.</strong> <span className="text-muted">It&apos;s read right here in your browser and never uploaded.</span></span></li>
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Card numbers are ignored.</strong> <span className="text-muted">Card, payment and approval lines are removed before anything is shown or saved.</span></span></li>
            <li className="flex gap-3"><span className="text-shield"><Icon name="shield-check" /></span><span><strong className="font-normal">Only item names are checked.</strong> <span className="text-muted">They&apos;re looked up in the official CPSC and FDA recall lists.</span></span></li>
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
        <Review draft={draft} onChange={setDraft} onCheck={checkRecalls} onRestart={restart} />
      )}

      {step.name === "checking" && (
        <div className="py-10 text-center" role="status">
          <p className="text-lg">Checking {draft?.items.length} items against official recall lists…</p>
          <p className="mt-2 text-sm text-muted">CPSC for household products, FDA for food.</p>
        </div>
      )}

      {step.name === "results" && draft && (
        <Results draft={draft} results={results} onSave={save} onRestart={restart} />
      )}
    </div>
  );
}

function Review({ draft, onChange, onCheck, onRestart }: { draft: Draft; onChange: (d: Draft) => void; onCheck: () => void; onRestart: () => void }) {
  const setItem = (id: string, change: Partial<Item>) =>
    onChange({ ...draft, items: draft.items.map((i) => (i.id === id ? { ...i, ...change } : i)) });
  const hasItems = draft.items.some((i) => i.name.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-card">Check what we read</h3>
        <p className="flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1 text-sm text-ok">
          <Icon name="shield-check" />
          {draft.removedLines > 0
            ? `${draft.removedLines} ${draft.removedLines === 1 ? "line" : "lines"} with card or payment details removed`
            : "No card details found"}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="text-sm"><span className="mb-1 block text-muted">Store</span>
          <input className={field} value={draft.merchant} onChange={(e) => onChange({ ...draft, merchant: e.target.value })} />
        </label>
        <label className="text-sm"><span className="mb-1 block text-muted">Date</span>
          <input type="date" className={field} value={draft.date} onChange={(e) => e.target.value && onChange({ ...draft, date: e.target.value })} />
        </label>
        <label className="text-sm"><span className="mb-1 block text-muted">Return window (days)</span>
          <input type="number" min={0} max={365} inputMode="numeric" className={field} value={draft.returnDays}
            onChange={(e) => onChange({ ...draft, returnDays: Math.max(0, Math.min(365, Number(e.target.value) || 0)) })} />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm text-muted">Items. Fix any names we got wrong: clear names find recalls more reliably.</legend>
        {draft.items.length === 0 && (
          <p className="mb-3 rounded-md bg-warn-soft p-3 text-sm text-warn">We couldn&apos;t find any items on this receipt. Add them below, or try a clearer, flatter photo.</p>
        )}
        <ul className="space-y-2">
          {draft.items.map((item, n) => (
            <li key={item.id} className="flex items-center gap-2">
              <input aria-label={`Item ${n + 1} name`} className={`${input} min-w-0 flex-1`} value={item.name} onChange={(e) => setItem(item.id, { name: e.target.value })} />
              <input aria-label={`Item ${n + 1} price`} inputMode="decimal" placeholder="Price" className={`${input} tabular w-20 shrink-0 text-right sm:w-24`}
                defaultValue={item.price !== null ? item.price.toFixed(2) : ""}
                onBlur={(e) => { const v = parseFloat(e.target.value.replace(/[$,\s]/g, "")); setItem(item.id, { price: Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null }); }} />
              <button type="button" aria-label={`Remove ${item.name || `item ${n + 1}`}`} onClick={() => onChange({ ...draft, items: draft.items.filter((i) => i.id !== item.id) })}
                className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted hover:bg-line hover:text-danger">
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => onChange({ ...draft, items: [...draft.items, { id: newId(), name: "", price: null }] })}
          className="mt-3 text-sm underline underline-offset-4">+ Add an item</button>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button type="button" onClick={onCheck} disabled={!hasItems} className={`${buttonClass("primary", "lg")} disabled:cursor-not-allowed disabled:opacity-50`}>
          Check for recalls
        </button>
        <button type="button" onClick={onRestart} className="text-sm underline underline-offset-4">Scan a different receipt</button>
      </div>
    </div>
  );
}

function Results({ draft, results, onSave, onRestart }: { draft: Draft; results: Record<string, CheckResult>; onSave: () => void; onRestart: () => void }) {
  const found = draft.items.filter((i) => { const r = results[i.id]; return r?.status === "ok" && r.matches.length > 0; }).length;
  const failed = draft.items.filter((i) => results[i.id]?.status === "error").length;

  return (
    <div className="space-y-6" aria-live="polite">
      <div>
        <h3 className="text-card">
          {found === 0 ? "No recalls found" : `${found} ${found === 1 ? "item has" : "items have"} a possible recall`}
        </h3>
        <p className="mt-1 text-sm text-muted">
          Checked {draft.items.length} items from {draft.merchant} against CPSC and FDA recalls from the last two years.
          {failed > 0 && ` ${failed} couldn't be checked right now; they'll be checked again from your list.`}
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
                {r?.status === "error" ? (
                  <span className="text-sm text-warn">Couldn&apos;t check</span>
                ) : matches.length === 0 ? (
                  <span className="flex items-center gap-1.5 text-sm text-ok"><Icon name="check" /> No recalls</span>
                ) : (
                  <span className="text-sm text-danger">Possible recall</span>
                )}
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
      <p className="text-xs text-muted">Saved purchases are checked again each day you open your list, so you hear about new recalls too.</p>
    </div>
  );
}
