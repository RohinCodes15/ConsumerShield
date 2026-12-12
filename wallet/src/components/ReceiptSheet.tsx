"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { addDays, daysBetween, formatDay, formatMoney, todayIso } from "@/lib/dates";
import { spent, type Purchase, type Reimbursement } from "@/lib/purchases";
import { removePurchase, updatePurchase } from "@/lib/store";
import { recheck } from "@/lib/watch";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";
import { RecallCard } from "./RecallCard";
import { ReceiptForm, type ReceiptDraft } from "./ReceiptForm";

const STATUS_LABEL: Record<Reimbursement["status"], string> = {
  "to-submit": "Not sent yet",
  submitted: "Sent, waiting",
  paid: "Paid back",
};

/** Everything about one saved receipt, with edit and delete. */
export function ReceiptSheet({ purchase, onClose }: { purchase: Purchase; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ReceiptDraft>(() => toDraft(purchase));
  const info = CATEGORIES[purchase.category];
  const today = todayIso();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  function saveEdits() {
    const items = draft.items.filter((i) => i.name.trim());
    const namesChanged = items.map((i) => i.name).join("|") !== purchase.items.map((i) => i.name).join("|");
    const next = {
      merchant: draft.merchant.trim() || purchase.merchant,
      purchasedOn: draft.date, category: draft.category, total: draft.total, items,
      returnDays: CATEGORIES[draft.category].recalls ? draft.returnDays : 0,
      reimbursement: CATEGORIES[draft.category].claimable
        ? purchase.reimbursement ?? { status: "to-submit" as const, amount: draft.total, updatedOn: today }
        : undefined,
    };
    updatePurchase(purchase.id, next);
    if (namesChanged || next.category !== purchase.category) void recheck({ ...purchase, ...next }, today);
    setEditing(false);
  }

  function remove() {
    if (!window.confirm(`Delete the receipt from ${purchase.merchant}?`)) return;
    removePurchase(purchase.id);
    dialog.current?.close();
  }

  const setReimbursement = (change: Partial<Reimbursement>) =>
    updatePurchase(purchase.id, {
      reimbursement: { status: "to-submit", amount: spent(purchase), ...purchase.reimbursement, ...change, updatedOn: today },
    });

  const returnBy = addDays(purchase.purchasedOn, purchase.returnDays);
  const returnLeft = daysBetween(today, returnBy);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="receipt-title"
      className="m-auto max-h-[calc(100dvh-24px)] w-[min(720px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-white p-5 sm:p-6">
        <div>
          <h2 id="receipt-title" className="text-xl">{purchase.merchant}</h2>
          <p className="mt-1 text-sm text-muted">
            {formatDay(purchase.purchasedOn)} · {info.label}{purchase.example && " · Example"}
          </p>
        </div>
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-md px-2 py-1 text-sm hover:bg-canvas">Close</button>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {editing ? (
          <>
            <ReceiptForm draft={draft} onChange={setDraft} />
            <div className="flex gap-3">
              <button type="button" onClick={saveEdits} className={buttonClass("primary", "md")}>Save changes</button>
              <button type="button" onClick={() => { setDraft(toDraft(purchase)); setEditing(false); }} className={buttonClass("soft", "md")}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-3xl tabular">{formatMoney(spent(purchase))}</p>

            <div>
              <h3 className="mb-2 text-sm text-muted">Items</h3>
              {purchase.items.length === 0 ? <p className="text-sm text-muted">No items on this receipt.</p> : (
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {purchase.items.map((i) => {
                    const recalls = purchase.recalls[i.id] ?? [];
                    return (
                      <li key={i.id} className="space-y-2 p-3 text-sm">
                        <p className="flex justify-between gap-4">
                          <span className="flex items-center gap-2">
                            {i.name}
                            {recalls.length > 0 && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">Possible recall</span>}
                          </span>
                          <span className="tabular text-muted">{i.price !== null ? formatMoney(i.price) : ""}</span>
                        </p>
                        {recalls.map((m) => <RecallCard key={m.id} recall={m} />)}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {info.recalls && (
                <>
                  <dt className="text-muted">Recalls</dt>
                  <dd>{purchase.checkedOn ? `Checked ${formatDay(purchase.checkedOn)}` : "Not checked yet"}</dd>
                  <dt className="text-muted">Return window</dt>
                  <dd>{purchase.returnDays === 0 ? "No returns" : returnLeft >= 0 ? `Open until ${formatDay(returnBy)} (${returnLeft} days)` : `Closed on ${formatDay(returnBy)}`}</dd>
                </>
              )}
              {purchase.fuel && (
                <>
                  <dt className="text-muted">Fuel</dt>
                  <dd>{purchase.fuel.gallons} gallons{purchase.fuel.pricePerGallon ? ` at $${purchase.fuel.pricePerGallon.toFixed(3)}/gal` : ""}</dd>
                </>
              )}
              {typeof purchase.insurancePaid === "number" && (
                <>
                  <dt className="text-muted">Insurance paid</dt>
                  <dd>{formatMoney(purchase.insurancePaid)}</dd>
                </>
              )}
            </dl>

            {info.claimable && (
              <fieldset className="rounded-xl bg-canvas p-4">
                <legend className="sr-only">Getting money back</legend>
                <p className="text-sm">Getting money back</p>
                <p className="mb-3 text-xs text-muted">Medical and dental bills can often be claimed from insurance, an HSA or an FSA. Track it here.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm"><span className="mb-1 block text-muted">Status</span>
                    <select className="h-10 w-full rounded-md border border-line-strong bg-white px-3" value={purchase.reimbursement?.status ?? "to-submit"}
                      onChange={(e) => setReimbursement({ status: e.target.value as Reimbursement["status"] })}>
                      {(Object.keys(STATUS_LABEL) as Reimbursement["status"][]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </select>
                  </label>
                  <label className="text-sm"><span className="mb-1 block text-muted">Amount to get back</span>
                    <input inputMode="decimal" className="tabular h-10 w-full rounded-md border border-line-strong bg-white px-3"
                      defaultValue={purchase.reimbursement?.amount?.toFixed(2) ?? spent(purchase).toFixed(2)}
                      onBlur={(e) => { const v = parseFloat(e.target.value.replace(/[$,\s]/g, "")); setReimbursement({ amount: Number.isFinite(v) ? v : null }); }} />
                  </label>
                </div>
              </fieldset>
            )}

            <label className="block text-sm"><span className="mb-1 block text-muted">Note</span>
              <textarea rows={2} defaultValue={purchase.note ?? ""} placeholder="Anything to remember, like a warranty or who it was for"
                onBlur={(e) => updatePurchase(purchase.id, { note: e.target.value.trim() || undefined })}
                className="w-full rounded-md border border-line-strong p-3" />
            </label>

            <div className="flex flex-wrap gap-3 border-t border-line pt-5">
              <button type="button" onClick={() => setEditing(true)} className={buttonClass("soft", "md")}><Icon name="edit" /> Edit receipt</button>
              <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 text-sm text-muted underline underline-offset-4 hover:text-danger">
                <Icon name="trash" /> Delete receipt
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

function toDraft(p: Purchase): ReceiptDraft {
  return { merchant: p.merchant, date: p.purchasedOn, category: p.category, returnDays: p.returnDays, total: p.total, items: p.items };
}
