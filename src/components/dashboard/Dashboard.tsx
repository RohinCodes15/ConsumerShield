"use client";

import Link from "next/link";
import { useState } from "react";
import { deriveAlerts, type Alert, type Severity } from "@/lib/alerts";
import { addDays, addMonths, daysBetween, formatDay, formatMoney, todayIso } from "@/lib/dates";
import type { ClaimReason, Purchase } from "@/lib/purchases";
import { removePurchase, resetDemo, usePurchases } from "@/lib/store";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ClaimSheet } from "./ClaimSheet";

const SEVERITY_STYLE: Record<Severity, { badge: string; label: string }> = {
  urgent: { badge: "bg-danger-soft text-danger", label: "Act soon" },
  soon: { badge: "bg-warn-soft text-warn", label: "Coming up" },
  info: { badge: "bg-shield-soft text-shield", label: "Worth a look" },
};

const KIND_ICON: Record<Alert["kind"], IconName> = { return: "clock", warranty: "shield-check", recall: "alert", refund: "tag" };

const VISIBLE_ALERTS = 3;

interface OpenClaim { purchaseId: string; reason: ClaimReason }

function AlertCard({ alert, first, onOpen }: { alert: Alert; first: boolean; onOpen: () => void }) {
  // A demo recall is not a verified one, so it never gets the red "act soon" treatment.
  const real = alert.kind === "recall" && alert.url;
  const style = alert.kind === "recall" && !alert.url
    ? { badge: "bg-canvas text-muted", label: "Demo notice" }
    : real ? { badge: SEVERITY_STYLE[alert.severity].badge, label: alert.severity === "urgent" ? "Model listed" : "Possible" } : SEVERITY_STYLE[alert.severity];
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className="mt-0.5 text-muted"><Icon name={KIND_ICON[alert.kind]} size={20} /></span>
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-base">{alert.title}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs ${style.badge}`}>{style.label}</span>
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted">{alert.detail}</p>
          {alert.url && <a href={alert.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm underline underline-offset-4">View the official notice</a>}
        </div>
      </div>
      <button type="button" onClick={onOpen}
        className={`h-[43px] shrink-0 rounded-md px-4 text-sm transition-[color,background-color,transform] duration-300 ease-ramp active:scale-[0.98] ${first ? "bg-shield text-white hover:bg-shield-hover" : "bg-canvas hover:bg-line"}`}>
        {alert.action}
      </button>
    </li>
  );
}

function PurchaseRow({ purchase, today }: { purchase: Purchase; today: string }) {
  const prot = purchase.protection;
  const returnBy = prot ? prot.returnBy : purchase.returnDays === 0 ? null : addDays(purchase.purchasedOn, purchase.returnDays);
  const warrantyTo = prot ? prot.warrantyEnds : purchase.warrantyMonths === 0 ? null : addMonths(purchase.purchasedOn, purchase.warrantyMonths);
  const returnLeft = returnBy ? daysBetween(today, returnBy) : 0;
  const returnNote = prot && prot.returnStatus === "estimated" ? " (estimate)" : "";
  const warrantyNote = prot && prot.warrantyStatus === "estimated" ? " (estimate)" : "";
  return (
    <li>
      <details className="group rounded-xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 marker:hidden">
          <span>
            <span className="block text-base">{purchase.item}</span>
            <span className="text-sm text-muted">{purchase.merchant} · {formatDay(purchase.purchasedOn)}</span>
          </span>
          <span className="flex items-center gap-3">
            {purchase.claim && <span className="rounded-full bg-canvas px-2 py-0.5 text-xs">{purchase.claim.sent ? "Claim sent" : "Claim drafted"}</span>}
            <span className="hidden rounded-full bg-canvas px-2 py-0.5 text-xs text-muted sm:inline">{prot ? "Your receipt" : "Demo"}</span>
            <span className="tabular text-sm">{formatMoney(purchase.price)}</span>
          </span>
        </summary>
        <div className="space-y-3 border-t border-line p-4 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
            <dt className="text-muted">Return window</dt>
            <dd>{!returnBy ? (prot ? "Not known. We have no verified policy for this store." : "No returns on record") : returnLeft >= 0 ? `Open until ${formatDay(returnBy)} (${returnLeft} days)${returnNote}` : `Closed on ${formatDay(returnBy)}`}</dd>
            <dt className="text-muted">Warranty</dt>
            <dd>{!warrantyTo ? (prot ? "Not known. We have no verified warranty for this item." : "None on record") : `Until ${formatDay(warrantyTo)}${warrantyNote}`}</dd>
            {prot && prot.recalls.length > 0 && <><dt className="text-muted">Recall notices</dt><dd>{prot.recalls.length} possible, see the alert above</dd></>}
            {prot && prot.recalls.length === 0 && <><dt className="text-muted">Recall check</dt><dd>{prot.recallCheck === "ok" ? "No notice matched. That is not proof the product is safe." : "Not completed. Try again later."}</dd></>}
          </dl>
          <button type="button" onClick={() => removePurchase(purchase.id)} className="inline-flex items-center gap-1.5 text-muted underline underline-offset-4 hover:text-danger">
            <Icon name="trash" /> Remove this purchase
          </button>
        </div>
      </details>
    </li>
  );
}

export function Dashboard() {
  const { purchases, ready, notice } = usePurchases();
  const [open, setOpen] = useState<OpenClaim | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (!ready) return <p className="py-24 text-center text-muted">Loading your purchases…</p>;

  const today = todayIso();
  const alerts = deriveAlerts(purchases, today);
  const shown = showAll ? alerts : alerts.slice(0, VISIBLE_ALERTS);
  const target = open ? purchases.find((p) => p.id === open.purchaseId) : undefined;

  return (
    <div className="space-y-12">
      {notice && <p role="status" className="rounded-lg border border-line-strong bg-white p-3 text-sm">{notice}</p>}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas p-3 text-sm">
        <p><strong className="font-normal">Demo data.</strong> Starter purchases and notices are made up. Anything tagged &quot;Your receipt&quot; came from a receipt you scanned. Everything lives only in this browser.</p>
        <button type="button" onClick={resetDemo} className="w-fit shrink-0 whitespace-nowrap underline underline-offset-4">Reset demo</button>
      </div>

      <section aria-labelledby="attention-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 id="attention-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">
            {alerts.length === 0 ? "You're all caught up" : `${alerts.length} ${alerts.length === 1 ? "thing needs" : "things need"} your attention`}
          </h1>
        </div>
        {alerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
            <p className="text-muted">Nothing is closing soon. Scan a receipt to track a new purchase.</p>
            <Link href="/#scan" className="mt-4 inline-flex h-[43px] items-center rounded-md bg-shield px-4 text-white hover:bg-shield-hover">Scan a receipt</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {shown.map((a, i) => (
              <AlertCard key={a.id} alert={a} first={i === 0} onOpen={() => setOpen({ purchaseId: a.purchaseId, reason: a.reason })} />
            ))}
          </ul>
        )}
        {alerts.length > VISIBLE_ALERTS && (
          <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="mt-4 text-sm underline underline-offset-4">
            {showAll ? "Show fewer" : `Show ${alerts.length - VISIBLE_ALERTS} more`}
          </button>
        )}
      </section>

      <section aria-labelledby="purchases-title">
        <div className="mb-5 flex items-end justify-between gap-3">
          <h2 id="purchases-title" className="text-lead">Your purchases</h2>
          <Link href="/#scan" className="text-sm underline underline-offset-4">Scan another receipt</Link>
        </div>
        {purchases.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">No purchases yet. Scan a receipt to add one.</p>
        ) : (
          <ul className="space-y-3">{purchases.map((p) => <PurchaseRow key={p.id} purchase={p} today={today} />)}</ul>
        )}
      </section>

      {open && target && <ClaimSheet key={`${target.id}-${open.reason}`} purchase={target} reason={open.reason} onClose={() => setOpen(null)} />}
    </div>
  );
}
