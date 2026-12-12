"use client";

import { useState } from "react";
import { EmptyState, ExampleBanner } from "@/components/Empty";
import { Icon } from "@/components/Icon";
import { ReceiptRow, useOpenReceipt } from "@/components/ReceiptList";
import { CATEGORIES, CATEGORY_ORDER, type Category } from "@/lib/categories";
import { formatMoney } from "@/lib/dates";
import { spent } from "@/lib/purchases";
import { clearAll, usePurchases } from "@/lib/store";

const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

export default function ReceiptsPage() {
  const { purchases, ready } = usePurchases();
  const { openReceipt, sheet } = useOpenReceipt();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");

  if (!ready) return <p className="py-24 text-center text-muted">Loading your receipts…</p>;
  if (purchases.length === 0) return <>{sheet}<EmptyState /></>;

  const q = query.trim().toLowerCase();
  const shown = purchases.filter((p) =>
    (category === "all" || p.category === category) &&
    (!q || p.merchant.toLowerCase().includes(q) || p.items.some((i) => i.name.toLowerCase().includes(q)) || (p.note ?? "").toLowerCase().includes(q)));

  const months = new Map<string, typeof shown>();
  for (const p of shown) months.set(p.purchasedOn.slice(0, 7), [...(months.get(p.purchasedOn.slice(0, 7)) ?? []), p]);
  const used = CATEGORY_ORDER.filter((c) => purchases.some((p) => p.category === c));

  return (
    <div>
      <ExampleBanner />
      <h1 className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">Receipts</h1>
      <p className="mt-2 text-muted">{purchases.length} saved. Tap one to see everything on it, edit it or delete it.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search receipts</span>
          <span className="pointer-events-none absolute left-3 top-3 text-muted"><Icon name="search" /></span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search stores, items or notes"
            className="h-10 w-full rounded-md border border-line-strong bg-white pl-9 pr-3 text-sm focus:border-ink focus:outline-none" />
        </label>
        <label className="text-sm">
          <span className="sr-only">Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | "all")}
            className="h-10 w-full rounded-md border border-line-strong bg-white px-3 sm:w-auto">
            <option value="all">All categories</option>
            {used.map((c) => <option key={c} value={c}>{CATEGORIES[c].label}</option>)}
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-muted">No receipts match. Try another word or category.</p>
      ) : (
        [...months].map(([ym, list]) => (
          <section key={ym} aria-label={monthLabel(ym)} className="mt-8">
            <h2 className="mb-3 flex justify-between text-sm text-muted">
              <span>{monthLabel(ym)}</span>
              <span className="tabular">{formatMoney(list.reduce((s, p) => s + spent(p), 0))}</span>
            </h2>
            <ul className="space-y-2">{list.map((p) => <ReceiptRow key={p.id} purchase={p} onOpen={() => openReceipt(p.id)} />)}</ul>
          </section>
        ))
      )}

      <button type="button" onClick={() => { if (window.confirm("Delete all saved receipts from this browser?")) clearAll(); }}
        className="mt-10 text-sm text-muted underline underline-offset-4 hover:text-danger">Delete all receipts</button>
      {sheet}
    </div>
  );
}
