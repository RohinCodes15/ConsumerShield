"use client";

import { CATEGORIES, CATEGORY_ORDER, type Category } from "@/lib/categories";
import type { Item } from "@/lib/purchases";
import { Icon } from "./Icon";

export interface ReceiptDraft {
  merchant: string;
  date: string;
  category: Category;
  returnDays: number;
  total: number | null;
  items: Item[];
}

const input = "h-10 rounded-md border border-line-strong bg-white px-3 text-sm focus:border-ink focus:outline-none";
const field = `${input} w-full`;

const parseMoney = (v: string) => {
  const n = parseFloat(v.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

/** Store, date, category, total and items, all editable. Used after a scan and when editing a saved receipt. */
export function ReceiptForm({ draft, onChange }: { draft: ReceiptDraft; onChange: (d: ReceiptDraft) => void }) {
  const setItem = (id: string, change: Partial<Item>) =>
    onChange({ ...draft, items: draft.items.map((i) => (i.id === id ? { ...i, ...change } : i)) });
  const showReturns = CATEGORIES[draft.category].recalls;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm sm:col-span-2"><span className="mb-1 block text-muted">Store or provider</span>
          <input className={field} value={draft.merchant} onChange={(e) => onChange({ ...draft, merchant: e.target.value })} />
        </label>
        <label className="text-sm"><span className="mb-1 block text-muted">Date</span>
          <input type="date" className={field} value={draft.date} onChange={(e) => e.target.value && onChange({ ...draft, date: e.target.value })} />
        </label>
        <label className="text-sm"><span className="mb-1 block text-muted">Category</span>
          <select className={field} value={draft.category} onChange={(e) => onChange({ ...draft, category: e.target.value as Category })}>
            {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORIES[c].label}</option>)}
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block text-muted">Total paid</span>
          <input inputMode="decimal" className={`${field} tabular`} placeholder="0.00" key={`total-${draft.total}`}
            defaultValue={draft.total !== null ? draft.total.toFixed(2) : ""}
            onBlur={(e) => onChange({ ...draft, total: parseMoney(e.target.value) })} />
        </label>
        {showReturns && (
          <label className="text-sm"><span className="mb-1 block text-muted">Return window (days)</span>
            <input type="number" min={0} max={365} inputMode="numeric" className={field} value={draft.returnDays}
              onChange={(e) => onChange({ ...draft, returnDays: Math.max(0, Math.min(365, Number(e.target.value) || 0)) })} />
          </label>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm text-muted">Items. Fix any names or prices we got wrong.</legend>
        {draft.items.length === 0 && (
          <p className="mb-3 rounded-md bg-warn-soft p-3 text-sm text-warn">No items found. Add them below, or try a clearer, flatter photo.</p>
        )}
        <ul className="space-y-2">
          {draft.items.map((item, n) => (
            <li key={item.id} className="flex items-center gap-2">
              <input aria-label={`Item ${n + 1} name`} className={`${input} min-w-0 flex-1`} value={item.name} onChange={(e) => setItem(item.id, { name: e.target.value })} />
              <input aria-label={`Item ${n + 1} price`} inputMode="decimal" placeholder="Price" className={`${input} tabular w-20 shrink-0 text-right sm:w-24`}
                defaultValue={item.price !== null ? item.price.toFixed(2) : ""}
                onBlur={(e) => setItem(item.id, { price: parseMoney(e.target.value) })} />
              <button type="button" aria-label={`Remove ${item.name || `item ${n + 1}`}`} onClick={() => onChange({ ...draft, items: draft.items.filter((i) => i.id !== item.id) })}
                className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted hover:bg-line hover:text-danger">
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => onChange({ ...draft, items: [...draft.items, { id: crypto.randomUUID(), name: "", price: null }] })}
          className="mt-3 text-sm underline underline-offset-4">+ Add an item</button>
      </fieldset>
    </div>
  );
}
