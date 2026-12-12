"use client";

import { useState } from "react";
import { EmptyState, ExampleBanner } from "@/components/Empty";
import { CATEGORIES } from "@/lib/categories";
import { addDays, formatMoney, todayIso } from "@/lib/dates";
import { categoryTotals, monthlyTotals, startOfMonth, startOfYear, storeHabits } from "@/lib/insights";
import { usePurchases } from "@/lib/store";

const monthShort = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-US", { month: "short" });
const monthLong = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

/** Six months of spending as columns. One series, one color; the value shows on hover or focus. */
function MonthColumns({ data }: { data: { month: string; total: number }[] }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  return (
    <div>
      <div className="flex h-48 items-end gap-2 border-b border-line-strong sm:gap-4" role="list" aria-label="Spending per month">
        {data.map((d, i) => (
          <div key={d.month} role="listitem" tabIndex={0} aria-label={`${monthLong(d.month)}: ${formatMoney(d.total)}`}
            className="group relative flex h-full flex-1 flex-col justify-end outline-none">
            <span className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white group-hover:block group-focus-visible:block">
              {monthLong(d.month)}: {formatMoney(d.total)}
            </span>
            {i === data.length - 1 && <span className="mb-1 text-center text-xs tabular text-muted group-hover:invisible">{formatMoney(d.total)}</span>}
            <div className={`mx-auto w-full max-w-12 rounded-t-[4px] ${i === data.length - 1 ? "bg-shield" : "bg-shield/45"} group-hover:bg-shield`}
              style={{ height: `${Math.max(d.total > 0 ? 2 : 0, (d.total / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4" aria-hidden="true">
        {data.map((d) => <span key={d.month} className="flex-1 text-center text-xs text-muted">{monthShort(d.month)}</span>)}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">Show as a table</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead><tr><th className="py-1 font-normal text-muted">Month</th><th className="py-1 text-right font-normal text-muted">Spent</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.month} className="border-t border-line"><td className="py-1">{monthLong(d.month)}</td><td className="tabular py-1 text-right">{formatMoney(d.total)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

export default function SpendingPage() {
  const { purchases, ready } = usePurchases();
  const [range, setRange] = useState<"month" | "year">("month");
  if (!ready) return <p className="py-24 text-center text-muted">Loading…</p>;
  if (purchases.length === 0) return <EmptyState title="No spending yet" />;

  const today = todayIso();
  const months = monthlyTotals(purchases, today, 6);
  const thisMonth = months[months.length - 1].total;
  const lastMonth = months[months.length - 2].total;
  const change = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;
  const from = range === "month" ? startOfMonth(today) : startOfYear(today);
  const cats = categoryTotals(purchases, from, today);
  const catMax = Math.max(...cats.map((c) => c.total), 1);
  const yearTotal = categoryTotals(purchases, startOfYear(today), today).reduce((s, c) => s + c.total, 0);
  const places = storeHabits(purchases.filter((p) => p.purchasedOn >= addDays(today, -90)))
    .map((h) => ({ ...h, total: h.averageSpend * h.visits })).sort((a, b) => b.total - a.total).slice(0, 5);

  return (
    <div className="space-y-12">
      <ExampleBanner />
      <section aria-labelledby="spend-title">
        <h1 id="spend-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">Spending</h1>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-canvas p-5">
            <p className="text-sm text-muted">This month so far</p>
            <p className="mt-1 text-2xl tabular">{formatMoney(thisMonth)}</p>
            {change !== null && <p className="mt-1 text-xs text-muted">{change === 0 ? "Same as" : `${Math.abs(change)}% ${change > 0 ? "more than" : "less than"}`} all of last month</p>}
          </div>
          <div className="rounded-xl bg-canvas p-5">
            <p className="text-sm text-muted">Last month</p>
            <p className="mt-1 text-2xl tabular">{formatMoney(lastMonth)}</p>
          </div>
          <div className="rounded-xl bg-canvas p-5">
            <p className="text-sm text-muted">This year</p>
            <p className="mt-1 text-2xl tabular">{formatMoney(yearTotal)}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="months-title">
        <h2 id="months-title" className="mb-8 text-lead">Last six months</h2>
        <MonthColumns data={months} />
      </section>

      <section aria-labelledby="cats-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 id="cats-title" className="text-lead">Where it goes</h2>
          <div role="group" aria-label="Time range" className="flex rounded-md bg-canvas p-1 text-sm">
            {(["month", "year"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
                className={`rounded px-3 py-1.5 ${range === r ? "bg-white shadow-sm" : "text-muted"}`}>
                {r === "month" ? "This month" : "This year"}
              </button>
            ))}
          </div>
        </div>
        {cats.length === 0 ? <p className="text-muted">No receipts in this period.</p> : (
          <ul className="space-y-3">
            {cats.map((c) => (
              <li key={c.category} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr_6rem]">
                <span className="truncate">{CATEGORIES[c.category].label}</span>
                <span className="h-5 rounded-r-[4px] bg-shield/80" style={{ width: `${Math.max(1, (c.total / catMax) * 100)}%` }}
                  title={`${CATEGORIES[c.category].label}: ${formatMoney(c.total)} across ${c.receipts} receipts`} aria-hidden="true" />
                <span className="tabular text-right">{formatMoney(c.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {places.length > 0 && (
        <section aria-labelledby="places-title">
          <h2 id="places-title" className="text-lead">Top places, last 90 days</h2>
          <ol className="mt-5 divide-y divide-line rounded-xl border border-line">
            {places.map((p) => (
              <li key={p.store} className="flex items-center justify-between gap-4 p-4 text-sm">
                <span><span className="block">{p.store}</span><span className="text-muted">{p.visits} {p.visits === 1 ? "visit" : "visits"}</span></span>
                <span className="tabular">{formatMoney(p.total)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
