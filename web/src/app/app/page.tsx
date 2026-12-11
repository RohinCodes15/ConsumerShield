"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/Button";
import { ClaimSheet } from "@/components/ClaimSheet";
import { EmptyState, ExampleBanner } from "@/components/Empty";
import { Icon, type IconName } from "@/components/Icon";
import { ReceiptRow, useOpenReceipt } from "@/components/ReceiptList";
import { deriveAlerts, type Alert, type AlertKind } from "@/lib/alerts";
import { formatMoney, todayIso } from "@/lib/dates";
import { categoryTotals, startOfMonth } from "@/lib/insights";
import { usePurchases } from "@/lib/store";

const ICON: Record<AlertKind, IconName> = { recall: "alert", return: "clock", restock: "cart", checkup: "calendar", claim: "file" };

function AlertRow({ alert, onOpen }: { alert: Alert; onOpen: () => void }) {
  const button = `${buttonClass(alert.kind === "recall" ? "primary" : "soft", "md")} shrink-0 text-sm`;
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className={`mt-0.5 ${alert.kind === "recall" ? "text-danger" : alert.urgent ? "text-warn" : "text-shield"}`}><Icon name={ICON[alert.kind]} size={20} /></span>
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span>{alert.title}</span>
            {alert.kind === "recall" && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">Safety</span>}
            {alert.kind === "return" && alert.urgent && <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs text-warn">Act soon</span>}
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted">{alert.detail}</p>
        </div>
      </div>
      {alert.href ? <Link href={alert.href} className={button}>{alert.action}</Link>
        : <button type="button" onClick={onOpen} className={button}>{alert.action}</button>}
    </li>
  );
}

export default function Overview() {
  const { purchases, ready } = usePurchases();
  const [open, setOpen] = useState<Alert | null>(null);
  const { openReceipt, sheet } = useOpenReceipt();

  if (!ready) return <p className="py-24 text-center text-muted">Loading your receipts…</p>;
  if (purchases.length === 0) return <EmptyState />;

  const today = todayIso();
  const alerts = deriveAlerts(purchases, today);
  const month = categoryTotals(purchases, startOfMonth(today), today);
  const monthTotal = month.reduce((s, c) => s + c.total, 0);
  const watched = purchases.reduce((n, p) => n + Object.keys(p.recalls).length, 0);
  const target = open?.purchaseId ? purchases.find((p) => p.id === open.purchaseId) : undefined;

  return (
    <div className="space-y-12">
      <ExampleBanner />

      <section aria-labelledby="attention-title">
        <h1 id="attention-title" className="mb-5 text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">
          {alerts.length === 0 ? "Nothing needs your attention" : `${alerts.length} ${alerts.length === 1 ? "thing needs" : "things need"} your attention`}
        </h1>
        {alerts.length === 0 ? (
          <p className="rounded-xl bg-ok/10 p-5 text-ok">No recalls, nothing to restock, and nothing due this week.</p>
        ) : (
          <ul className="space-y-3">{alerts.map((a) => <AlertRow key={a.id} alert={a} onOpen={() => setOpen(a)} />)}</ul>
        )}
      </section>

      <section aria-label="At a glance" className="grid gap-4 sm:grid-cols-3">
        <Link href="/app/spending" className="rounded-xl bg-canvas p-5 hover:bg-line/60">
          <p className="text-sm text-muted">Spent this month</p>
          <p className="mt-1 text-2xl tabular">{formatMoney(monthTotal)}</p>
        </Link>
        <Link href="/app/receipts" className="rounded-xl bg-canvas p-5 hover:bg-line/60">
          <p className="text-sm text-muted">Receipts saved</p>
          <p className="mt-1 text-2xl tabular">{purchases.length}</p>
        </Link>
        <div className="rounded-xl bg-canvas p-5">
          <p className="text-sm text-muted">Items watched for recalls</p>
          <p className="mt-1 text-2xl tabular">{watched}</p>
        </div>
      </section>

      <section aria-labelledby="recent-title">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 id="recent-title" className="text-lead">Recent receipts</h2>
          <Link href="/app/receipts" className="text-sm underline underline-offset-4">See all</Link>
        </div>
        <ul className="space-y-2">{purchases.slice(0, 5).map((p) => <ReceiptRow key={p.id} purchase={p} onOpen={() => openReceipt(p.id)} />)}</ul>
      </section>

      {open && target && open.itemId && <ClaimSheet key={open.id} purchase={target} alert={open} onClose={() => setOpen(null)} />}
      {sheet}
    </div>
  );
}
