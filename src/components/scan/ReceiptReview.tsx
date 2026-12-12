"use client";

import { useState } from "react";
import { daysBetween, todayIso } from "@/lib/dates";
import { findDuplicates } from "@/lib/intel/duplicates";
import { formatCents, parseCents } from "@/lib/intel/money";
import { arithmeticIssues } from "@/lib/intel/validate";
import { extractModel } from "@/lib/intel/parse";
import type { ReceiptDraft, VerifiedReceipt } from "@/lib/intel/schema";
import type { Purchase } from "@/lib/purchases";
import { Icon } from "@/components/ui/Icon";

const LOW = 0.6;
const input = "h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-shield";
const flagged = "border-warn bg-warn-soft/40";

/** Rejects missing, impossible (2026-02-31) and future dates. */
function dateIssue(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter the purchase date.";
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return "That date does not exist.";
  if (daysBetween(todayIso(), value) > 0) return "The purchase date cannot be in the future.";
  return null;
}

interface Row { key: number; name: string; quantity: string; price: string; upc?: string; model: string; showModel: boolean }

const toRows = (d: ReceiptDraft): Row[] =>
  d.items.map((it, i) => ({ key: i, name: it.name, quantity: String(it.quantity), price: (it.totalCents / 100).toFixed(2), upc: it.upc, model: it.model ?? "", showModel: false }));

interface Props {
  readonly draft: ReceiptDraft;
  readonly saved: readonly Purchase[];
  readonly busy: boolean;
  readonly onConfirm: (receipt: VerifiedReceipt) => void;
  readonly onCancel: () => void;
}

/** Step two: the user checks what was read. Nothing is matched until they confirm. */
export function ReceiptReview({ draft, saved, busy, onConfirm, onCancel }: Props) {
  const [merchant, setMerchant] = useState(draft.merchant ?? "");
  const [date, setDate] = useState(draft.purchaseDate ?? "");
  const [rows, setRows] = useState<Row[]>(() => toRows(draft));
  const [total, setTotal] = useState(draft.totalCents === null ? "" : (draft.totalCents / 100).toFixed(2));
  const [nextKey, setNextKey] = useState(draft.items.length);
  const [attempted, setAttempted] = useState(false);
  const [verified, setVerified] = useState(false);

  const parsedRows = rows.map((r) => ({ ...r, cents: parseCents(r.price), qty: Number(r.quantity) }));
  const rowProblem = (r: (typeof parsedRows)[number]) => r.name.trim().length === 0 || r.cents === null || !Number.isInteger(r.qty) || r.qty < 1 || (!!r.upc && !/^\d{12,14}$/.test(r.upc));
  const totalCents = total.trim() === "" ? null : parseCents(total);

  const items = parsedRows.filter((r) => !rowProblem(r)).map((r) => ({
    name: r.name.trim().slice(0, 120), quantity: r.qty, totalCents: r.cents as number,
    ...(r.upc ? { upc: r.upc } : {}),
    ...(r.model.trim() ? { model: r.model.trim().toUpperCase().slice(0, 40) } : {}),
  }));

  const math = arithmeticIssues({ items, subtotalCents: draft.subtotalCents, taxCents: draft.taxCents, discountCents: draft.discountCents, totalCents });
  const dupes = findDuplicates({ merchant, purchaseDate: date || null, items }, saved);

  const dateProblem = dateIssue(date);
  const dateOk = dateProblem === null;
  const canContinue = verified && merchant.trim().length > 0 && dateOk && items.length > 0 && !parsedRows.some(rowProblem);

  const submit = () => {
    setAttempted(true);
    if (!canContinue) return;
    onConfirm({
      ...draft, merchant: merchant.trim().slice(0, 80), purchaseDate: date, items, totalCents,
      issues: [], confidence: { ...draft.confidence },
    });
  };

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const hint = (c: number) => c < LOW;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg">Check what we read</h3>
        <p className="mt-1 text-sm text-muted">Fix anything that looks wrong. We only look up recalls and policies after you confirm.</p>
      </div>

      {draft.issues.filter((i) => i.severity !== "info").length > 0 && (
        <ul className="space-y-1 rounded-lg bg-warn-soft p-3 text-sm text-warn" aria-label="Things to check">
          {draft.issues.filter((i) => i.severity !== "info").map((i) => <li key={i.code} className="flex gap-2"><Icon name="alert" /> <span>{i.message}</span></li>)}
        </ul>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Store
          <input className={`${input} mt-1 ${hint(draft.confidence.merchant) || (attempted && !merchant.trim()) ? flagged : ""}`} value={merchant} maxLength={80} onChange={(e) => setMerchant(e.target.value)} />
        </label>
        <label className="block text-sm">Purchase date
          <input type="date" className={`${input} mt-1 ${hint(draft.confidence.purchaseDate) || (attempted && !dateOk) ? flagged : ""}`} value={date} onChange={(e) => setDate(e.target.value)} />
          {attempted && dateProblem && <span role="alert" className="mt-1 block text-sm text-danger">{dateProblem}</span>}
        </label>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm">Items</legend>
        {rows.map((r) => (
          <div key={r.key} className="space-y-2 rounded-lg border border-line p-3">
            <div className="grid grid-cols-[1fr_64px_96px] gap-2">
              <input aria-label="Item name" className={`${input} ${hint(draft.confidence.items) ? flagged : ""}`} value={r.name} maxLength={120} onChange={(e) => update(r.key, { name: e.target.value, model: r.model || extractModel(e.target.value) || "" })} />
              <input aria-label="Quantity" inputMode="numeric" className={input} value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} />
              <input aria-label="Line price" inputMode="decimal" className={input} value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} />
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              {r.upc !== undefined && <label>Barcode
                <input className={`${input} h-8 w-40`} value={r.upc} inputMode="numeric" maxLength={14} onChange={(e) => update(r.key, { upc: e.target.value })} />
                {r.upc && !/^\d{12,14}$/.test(r.upc) && <span role="alert">Enter 12–14 digits or clear this barcode.</span>}
              </label>}
              {r.showModel || r.model ? (
                <label className="flex items-center gap-2 text-muted">Model number
                  <input aria-label="Model number" className={`${input} h-8 w-40`} value={r.model} maxLength={40} onChange={(e) => update(r.key, { model: e.target.value })} />
                </label>
              ) : (
                <button type="button" className="text-muted underline underline-offset-4" onClick={() => update(r.key, { showModel: true })}>Add model number for a closer recall match</button>
              )}
              <button type="button" className="inline-flex items-center gap-1 text-muted underline underline-offset-4 hover:text-danger" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                <Icon name="trash" /> Remove
              </button>
            </div>
            {attempted && rowProblem(parsedRows.find((p) => p.key === r.key)!) && <p role="alert" className="text-sm text-danger">Enter a name, a whole-number quantity and a price like 12.99.</p>}
          </div>
        ))}
        <button type="button" className="text-sm underline underline-offset-4" onClick={() => { setRows((rs) => [...rs, { key: nextKey, name: "", quantity: "1", price: "", model: "", showModel: false }]); setNextKey((k) => k + 1); }}>
          Add an item
        </button>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2">Receipt total
          <input aria-label="Receipt total" inputMode="decimal" className={`${input} w-28 ${hint(draft.confidence.totals) ? flagged : ""}`} value={total} onChange={(e) => setTotal(e.target.value)} />
        </label>
        <span className="text-muted">Items add up to {formatCents(items.reduce((a, i) => a + i.totalCents, 0))}</span>
      </div>
      {math.map((m) => <p key={m.code} className="flex gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn"><Icon name="alert" /> <span>{m.message}</span></p>)}
      {dupes.length > 0 && <p className="rounded-lg bg-canvas p-3 text-sm">It looks like you already saved this purchase ({dupes[0].item}). You can still continue.</p>}

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-1 accent-shield" />
        <span>I checked the merchant, date, item names, model numbers, barcodes and quantities against my receipt.</span>
      </label>
      {attempted && !verified && <p role="alert" className="text-sm text-danger">Confirm you checked the details before we look anything up.</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button type="button" disabled={busy} onClick={submit} className="inline-flex h-[51px] items-center justify-center rounded-md bg-shield px-5 text-base text-white transition-[color,background-color,transform] duration-300 ease-ramp hover:bg-shield-hover active:scale-[0.98] disabled:opacity-60">
          {busy ? "Checking…" : "Check protection"}
        </button>
        <button type="button" onClick={onCancel} className="text-sm underline underline-offset-4">Start over</button>
      </div>
    </div>
  );
}
