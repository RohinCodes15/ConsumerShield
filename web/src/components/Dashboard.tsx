"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { deriveAlerts, type Alert } from "@/lib/alerts";
import { addDays, daysBetween, formatDay, formatMoney, todayIso } from "@/lib/dates";
import type { Purchase } from "@/lib/purchases";
import { checkItem, type RecallMatch } from "@/lib/recalls";
import { clearAll, removePurchase, setRecalls, usePurchases } from "@/lib/store";
import { buttonClass } from "./Button";
import { ClaimSheet } from "./ClaimSheet";
import { Icon } from "./Icon";
import { RecallCard } from "./RecallCard";

/** Re-checks one purchase. Keeps the previous result for any item that can't be checked right now. */
async function recheck(p: Purchase, today: string) {
  const next: Record<string, RecallMatch[]> = {};
  let allOk = true;
  await Promise.all(p.items.map(async (item) => {
    const r = await checkItem(item.name, today);
    if (r.status === "ok") next[item.id] = r.matches;
    else { next[item.id] = p.recalls[item.id] ?? []; allOk = false; }
  }));
  setRecalls(p.id, next, allOk ? today : p.checkedOn ?? "");
  return allOk;
}

function AlertCard({ alert, onOpen }: { alert: Alert; onOpen: () => void }) {
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className={`mt-0.5 ${alert.kind === "recall" ? "text-danger" : "text-warn"}`}><Icon name={alert.kind === "recall" ? "alert" : "clock"} size={20} /></span>
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span>{alert.title}</span>
            {alert.urgent && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">{alert.kind === "recall" ? "Safety" : "Act soon"}</span>}
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted">{alert.detail}</p>
        </div>
      </div>
      <button type="button" onClick={onOpen} className={`${buttonClass(alert.kind === "recall" ? "primary" : "soft", "md")} shrink-0 text-sm`}>
        {alert.action}
      </button>
    </li>
  );
}

function PurchaseRow({ purchase, today }: { purchase: Purchase; today: string }) {
  const returnBy = addDays(purchase.purchasedOn, purchase.returnDays);
  const left = daysBetween(today, returnBy);
  const flagged = purchase.items.filter((i) => (purchase.recalls[i.id] ?? []).length > 0).length;
  return (
    <li>
      <details className="rounded-xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 marker:hidden">
          <span>
            <span className="block">{purchase.merchant}</span>
            <span className="text-sm text-muted">{formatDay(purchase.purchasedOn)} · {purchase.items.length} {purchase.items.length === 1 ? "item" : "items"}</span>
          </span>
          <span className="flex items-center gap-3 text-sm">
            {purchase.claim?.sent && <span className="rounded-full bg-canvas px-2 py-0.5 text-xs">Message sent</span>}
            {flagged > 0
              ? <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">{flagged} possible {flagged === 1 ? "recall" : "recalls"}</span>
              : <span className="flex items-center gap-1 text-ok"><Icon name="check" /> No recalls</span>}
          </span>
        </summary>
        <div className="space-y-4 border-t border-line p-4 text-sm">
          <ul className="space-y-2">
            {purchase.items.map((i) => (
              <li key={i.id} className="space-y-2">
                <p className="flex justify-between gap-4"><span>{i.name}</span><span className="tabular text-muted">{i.price !== null ? formatMoney(i.price) : ""}</span></p>
                {(purchase.recalls[i.id] ?? []).map((m) => <RecallCard key={m.id} recall={m} />)}
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-t border-line pt-3">
            <dt className="text-muted">Return window</dt>
            <dd>{purchase.returnDays === 0 ? "No returns" : left >= 0 ? `Open until ${formatDay(returnBy)} (${left} days)` : `Closed on ${formatDay(returnBy)}`}</dd>
            <dt className="text-muted">Last checked</dt>
            <dd>{purchase.checkedOn ? formatDay(purchase.checkedOn) : "Not yet"}</dd>
          </dl>
          <button type="button" onClick={() => removePurchase(purchase.id)} className="inline-flex items-center gap-1.5 text-muted underline underline-offset-4 hover:text-danger">
            <Icon name="trash" /> Remove this receipt
          </button>
        </div>
      </details>
    </li>
  );
}

export function Dashboard() {
  const { purchases, ready } = usePurchases();
  const [open, setOpen] = useState<Alert | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const autoChecked = useRef(false);
  const today = todayIso();

  async function checkAll(onlyStale: boolean) {
    const due = purchases.filter((p) => !onlyStale || p.checkedOn !== today);
    if (due.length === 0) return;
    setChecking(true);
    const ok = await Promise.all(due.map((p) => recheck(p, today)));
    setCheckFailed(ok.includes(false));
    setChecking(false);
  }

  // Once a day, look for new recalls on everything saved.
  useEffect(() => {
    if (!ready || autoChecked.current) return;
    autoChecked.current = true;
    void checkAll(true);
  });

  if (!ready) return <p className="py-24 text-center text-muted">Loading your receipts…</p>;

  const alerts = deriveAlerts(purchases, today);
  const target = open ? purchases.find((p) => p.id === open.purchaseId) : undefined;

  if (purchases.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
        <h1 className="text-h2-md">No receipts yet</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">Scan a receipt and everything on it is checked against official recall lists, then watched for new recalls.</p>
        <Link href="/#scan" className={`${buttonClass("primary", "lg")} mt-6`}>Scan a receipt</Link>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <section aria-labelledby="attention-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 id="attention-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">
            {alerts.length === 0 ? "Nothing needs your attention" : `${alerts.length} ${alerts.length === 1 ? "thing needs" : "things need"} your attention`}
          </h1>
          <p className="text-sm text-muted" aria-live="polite">
            {checking ? "Checking for new recalls…" : checkFailed ? "Some items couldn't be checked. Try again later." : "Checked for recalls today"}
          </p>
        </div>
        {alerts.length === 0 ? (
          <p className="rounded-xl bg-ok/10 p-5 text-ok">No recalls on anything you&apos;ve saved, and no return windows closing this week.</p>
        ) : (
          <ul className="space-y-3">
            {alerts.map((a) => <AlertCard key={a.id} alert={a} onOpen={() => setOpen(a)} />)}
          </ul>
        )}
      </section>

      <section aria-labelledby="purchases-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 id="purchases-title" className="text-lead">Your receipts</h2>
          <div className="flex items-center gap-4 text-sm">
            <button type="button" onClick={() => checkAll(false)} disabled={checking} className="underline underline-offset-4 disabled:opacity-50">Check again now</button>
            <Link href="/#scan" className="underline underline-offset-4">Scan another receipt</Link>
          </div>
        </div>
        <ul className="space-y-3">{purchases.map((p) => <PurchaseRow key={p.id} purchase={p} today={today} />)}</ul>
        <button type="button" onClick={() => { if (window.confirm("Remove all saved receipts from this browser?")) clearAll(); }}
          className="mt-6 text-sm text-muted underline underline-offset-4 hover:text-danger">Remove all receipts</button>
      </section>

      {open && target && <ClaimSheet key={open.id} purchase={target} alert={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
