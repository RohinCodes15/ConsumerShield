"use client";

import { useState } from "react";
import { buttonClass } from "@/components/Button";
import { EmptyState, ExampleBanner } from "@/components/Empty";
import { Icon } from "@/components/Icon";
import { CATEGORIES } from "@/lib/categories";
import { formatDay, formatMoney, todayIso } from "@/lib/dates";
import { fuelStats, restockList, storeHabits, upcomingCheckups, type RestockItem } from "@/lib/insights";
import { usePurchases } from "@/lib/store";

const SOON_DAYS = 3;
const LATER_DAYS = 14;

function when(daysUntil: number): string {
  if (daysUntil < 0) return `${-daysUntil} ${daysUntil === -1 ? "day" : "days"} overdue`;
  if (daysUntil === 0) return "due today";
  if (daysUntil === 1) return "due tomorrow";
  return `in ${daysUntil} days`;
}

async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (navigator.share) { await navigator.share({ title, text }); return "shared"; }
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

function TripList({ store, items }: { store: string; items: RestockItem[] }) {
  const [got, setGot] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string>("");
  const left = items.filter((i) => !got.has(i.key));
  const estimate = left.reduce((s, i) => s + (i.lastPrice ?? 0), 0);

  async function share() {
    const text = `${store} list\n${left.map((i) => `- ${i.name}`).join("\n")}`;
    const r = await shareText(`${store} list`, text);
    setStatus(r === "copied" ? "List copied." : r === "failed" ? "Couldn't share. Select the items and copy them by hand." : "");
  }

  return (
    <article className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg">{store}</h3>
        <p className="text-sm text-muted">About {formatMoney(estimate)} for {left.length} {left.length === 1 ? "item" : "items"}</p>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {items.map((i) => (
          <li key={i.key} className="py-2.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-shield" checked={got.has(i.key)}
                onChange={() => setGot((s) => { const n = new Set(s); if (n.has(i.key)) n.delete(i.key); else n.add(i.key); return n; })} />
              <span className="flex-1">
                <span className={got.has(i.key) ? "text-muted line-through" : ""}>{i.name}</span>
                <span className="block text-xs text-muted">
                  Every {i.everyDays} days · {when(i.daysUntil)}{i.lastPrice !== null && ` · last ${formatMoney(i.lastPrice)}`}
                </span>
                {i.cheaper && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ok/10 px-2 py-0.5 text-xs text-ok">
                    <Icon name="tag" /> {formatMoney(i.cheaper.price)} at {i.cheaper.store}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={share} disabled={left.length === 0} className={`${buttonClass("soft", "md")} text-sm disabled:opacity-50`}><Icon name="copy" /> Share list</button>
        <p aria-live="polite" className="text-sm text-ok">{status}</p>
      </div>
    </article>
  );
}

export default function PlanPage() {
  const { purchases, ready } = usePurchases();
  if (!ready) return <p className="py-24 text-center text-muted">Loading…</p>;
  if (purchases.length === 0) return <EmptyState title="Nothing to plan yet" text="Plans come from patterns. Scan a few receipts from the same places, or load the examples to see how it works." />;

  const today = todayIso();
  const restock = restockList(purchases, today);
  const soon = restock.filter((r) => r.daysUntil <= SOON_DAYS);
  const later = restock.filter((r) => r.daysUntil > SOON_DAYS && r.daysUntil <= LATER_DAYS);
  const byStore = new Map<string, RestockItem[]>();
  for (const r of soon) byStore.set(r.usualStore, [...(byStore.get(r.usualStore) ?? []), r]);
  const habits = storeHabits(purchases).filter((h) => h.visits >= 2);
  const checkups = upcomingCheckups(purchases, today);
  const fuel = fuelStats(purchases);

  return (
    <div className="space-y-12">
      <ExampleBanner />
      <section aria-labelledby="trip-title">
        <h1 id="trip-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">Your next trip</h1>
        <p className="mt-2 max-w-2xl text-muted">Things you buy regularly that are due about now, worked out from how often they show up on your receipts.</p>
        {soon.length === 0 ? (
          <p className="mt-6 rounded-xl bg-canvas p-5 text-muted">
            {restock.length === 0
              ? "No patterns yet. Once an item shows up on two or more receipts, it'll appear here when you're likely to need it again."
              : "Nothing is due in the next few days."}
          </p>
        ) : (
          <div className="mt-6 space-y-4">{[...byStore].map(([store, items]) => <TripList key={store} store={store} items={items} />)}</div>
        )}
        {later.length > 0 && (
          <div className="mt-6">
            <h2 className="mb-2 text-sm text-muted">Coming up in the next two weeks</h2>
            <ul className="flex flex-wrap gap-2">
              {later.map((r) => <li key={r.key} className="rounded-full bg-canvas px-3 py-1 text-sm">{r.name} <span className="text-muted">· {formatDay(r.nextDue).replace(/, \d{4}$/, "")}</span></li>)}
            </ul>
          </div>
        )}
      </section>

      {habits.length > 0 && (
        <section aria-labelledby="habits-title">
          <h2 id="habits-title" className="text-lead">Places and bills that repeat</h2>
          <p className="mt-2 text-muted">How often you visit, what you usually get, and when you&apos;re likely back.</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {habits.map((h) => { const bill = h.category === "insurance" || h.category === "utilities"; return (
              <li key={h.store} className="rounded-xl bg-canvas p-5">
                <p className="flex items-baseline justify-between gap-2"><span>{h.store}</span><span className="text-xs text-muted">{CATEGORIES[h.category].label}</span></p>
                <p className="mt-1 text-sm text-muted">
                  {h.visits} {bill ? "bills" : "visits"}{h.everyDays && `, about every ${h.everyDays} days`} · usually {formatMoney(h.averageSpend)}
                </p>
                {h.usual.length > 0 && !bill && (
                  <p className="mt-3 text-sm">
                    <span className="text-muted">{h.category === "dining" ? "Your usual order: " : "Usually in your basket: "}</span>
                    {h.usual.slice(0, 5).join(", ")}
                  </p>
                )}
                {h.nextVisit && <p className="mt-2 text-xs text-muted">{bill ? "Next bill" : "Next visit"} likely around {formatDay(h.nextVisit)}</p>}
              </li>
            ); })}
          </ul>
        </section>
      )}

      {checkups.length > 0 && (
        <section aria-labelledby="checkups-title">
          <h2 id="checkups-title" className="text-lead">Appointments to book</h2>
          <ul className="mt-5 space-y-2">
            {checkups.map((c) => (
              <li key={c.provider} className="flex items-center justify-between gap-4 rounded-xl border border-line bg-white p-4">
                <span className="flex items-center gap-3">
                  <span className="text-shield"><Icon name="calendar" size={20} /></span>
                  <span>
                    <span className="block capitalize">{c.kind}</span>
                    <span className="text-sm text-muted">{c.provider} · last visit {formatDay(c.lastVisit)}</span>
                  </span>
                </span>
                <span className={`shrink-0 text-sm ${c.daysUntil <= 30 ? "text-warn" : "text-muted"}`}>Due {formatDay(c.nextDue)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fuel && (
        <section aria-labelledby="fuel-title">
          <h2 id="fuel-title" className="text-lead">Gas</h2>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Fill-ups", String(fuel.fillUps)],
              ["Every", fuel.everyDays ? `${fuel.everyDays} days` : "Not enough data"],
              ["Usual fill-up", formatMoney(fuel.averageCost)],
              ["Average price", fuel.averagePricePerGallon ? `$${fuel.averagePricePerGallon.toFixed(2)}/gal` : "Not on receipts"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-canvas p-4">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-lg tabular">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
