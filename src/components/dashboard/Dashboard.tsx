"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGroup, MotionConfig, motion } from "motion/react";
import { useEffect, useState } from "react";
import { deriveAlerts, type Alert, type Severity } from "@/lib/alerts";
import { formatDay, todayIso } from "@/lib/dates";
import { hasDemoRows, parseNext, savedReceipt } from "@/lib/handoff";
import type { ClaimReason } from "@/lib/purchases";
import { resetDemo, usePurchases } from "@/lib/store";
import { groupPurchases, type PurchaseGroup } from "@/lib/timeline";
import { filterPurchases, summaryCounts, type PurchaseFilter } from "@/lib/dashboard-view";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ShieldMark } from "@/components/scan/scanner/ShieldMark";
import { ClaimSheet } from "./ClaimSheet";
import { PurchaseCard } from "./PurchaseCard";
import { PurchaseFilters } from "./PurchaseFilters";
import { SummaryTiles } from "./SummaryTiles";
import { RecallRadar } from "./RecallRadar";

const SEVERITY_STYLE: Record<Severity, { badge: string; label: string }> = {
  urgent: { badge: "bg-danger-soft text-danger", label: "Act soon" },
  soon: { badge: "bg-warn-soft text-warn", label: "Coming up" },
  info: { badge: "bg-shield-soft text-shield", label: "Worth a look" },
};

const KIND_ICON: Record<Alert["kind"], IconName> = { return: "clock", warranty: "shield-check", recall: "alert", refund: "tag" };

const VISIBLE_ALERTS = 3;

interface OpenClaim { purchaseId: string; reason: ClaimReason }

function GroupHeader({ group }: { group: PurchaseGroup }) {
  const count = group.purchases.length;
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-dashed border-line-strong px-4 py-3">
      <h3 className="text-base">{group.merchant} · {formatDay(group.purchasedOn)} · {count} {count === 1 ? "item" : "items"}</h3>
      <p className="text-sm text-muted">{group.next ? `Next deadline: ${group.next.title}. ${group.next.summary}` : "No open deadlines"}</p>
    </header>
  );
}

export function DashboardSkeleton() {
  const block = "rounded-xl bg-canvas motion-safe:animate-pulse";
  return (
    <div role="status" aria-label="Loading your purchases" aria-busy="true" className="space-y-12">
      <div className="space-y-5"><div className={`${block} h-9 w-2/3 max-w-md`} /><div className={`${block} h-24`} /></div>
      <div className="space-y-4"><div className={`${block} h-7 w-40`} /><div className={`${block} h-20`} /><div className={`${block} h-20`} /></div>
    </div>
  );
}

function PurchaseGroups({ groups, today, savedId, openId, onClaim }: { groups: readonly PurchaseGroup[]; today: string; savedId: string | null; openId: string | null; onClaim: (purchaseId: string, reason: ClaimReason) => void }) {
  return (
    <LayoutGroup>
      <ul aria-label="Purchases, soonest deadline first" className="space-y-4">
        {groups.map((group) => (
          <motion.li key={group.key} layout="position" initial={{ y: 10 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 160, damping: 24 }}>
            {group.receiptId ? (
              <div id={`receipt-${group.receiptId}`} className={`scroll-mt-24 rounded-2xl border bg-canvas/40 transition-colors duration-700 ${group.receiptId === savedId ? "border-shield" : "border-line"}`}>
                <GroupHeader group={group} />
                <ul className="space-y-2 p-2">{group.purchases.map((p) => <PurchaseCard key={p.id} purchase={p} today={today} defaultOpen={p.id === openId} onClaim={onClaim} />)}</ul>
              </div>
            ) : (
              <ul>{group.purchases.map((p) => <PurchaseCard key={p.id} purchase={p} today={today} onClaim={onClaim} />)}</ul>
            )}
          </motion.li>
        ))}
      </ul>
    </LayoutGroup>
  );
}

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
        className={`h-[43px] shrink-0 rounded-md px-4 text-sm transition-[color,background-color,transform] duration-300 ease-ramp active:scale-[0.98] ${first ? "bg-lime text-ink hover:bg-lime-hover" : "bg-canvas hover:bg-line"}`}>
        {alert.action}
      </button>
    </li>
  );
}

export function Dashboard() {
  const { purchases, ready, notice } = usePurchases();
  const params = useSearchParams();
  const [open, setOpen] = useState<OpenClaim | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<PurchaseFilter>("all");
  const [query, setQuery] = useState("");

  // Kept from the address the scanner navigated to, then removed from it so a reload does not announce the save again.
  // The value is only ever matched against receipts on file.
  const router = useRouter();
  const [savedId] = useState(() => params.get("saved"));
  const [next] = useState(() => parseNext(params.get("next")));
  const [autoClosed, setAutoClosed] = useState(false);
  useEffect(() => { if (savedId) router.replace("/app", { scroll: false }); }, [savedId, router]);
  const saved = ready ? savedReceipt(purchases, savedId) : null;
  const savedReceiptId = saved?.receiptId;
  useEffect(() => {
    if (!savedReceiptId) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = next === "radar" ? "radar" : `receipt-${savedReceiptId}`;
    document.getElementById(target)?.scrollIntoView({ block: next === "radar" ? "start" : "center", behavior: calm ? "auto" : "smooth" });
  }, [savedReceiptId, next]);

  if (!ready) return <DashboardSkeleton />;

  const today = todayIso();
  const alerts = deriveAlerts(purchases, today);
  const allGroups = groupPurchases(purchases, today);
  const filtering = filter !== "all" || query.trim() !== "";
  const visible = filterPurchases(purchases, today, { filter, query });
  const groups = filtering ? groupPurchases(visible, today) : allGroups;
  const filterCounts: Record<PurchaseFilter, number> = {
    all: filterPurchases(purchases, today, { filter: "all", query }).length, open: filterPurchases(purchases, today, { filter: "open", query }).length,
    soon: filterPurchases(purchases, today, { filter: "soon", query }).length, expired: filterPurchases(purchases, today, { filter: "expired", query }).length,
    recall: filterPurchases(purchases, today, { filter: "recall", query }).length,
  };
  const shown = showAll ? alerts : alerts.slice(0, VISIBLE_ALERTS);
  // "Save and build a claim" opens that receipt's claim once, derived rather than set from an effect.
  const autoOpen: OpenClaim | null = next === "claim" && !autoClosed && saved?.claimTarget ? saved.claimTarget : null;
  const active = open ?? autoOpen;
  const target = active ? purchases.find((p) => p.id === active.purchaseId) : undefined;

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-12">
      {notice && <p role="status" className="rounded-lg border border-line-strong bg-white p-3 text-sm">{notice}</p>}
      {saved && (
        <motion.div role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="flex items-center gap-3 rounded-xl border border-shield bg-shield-soft p-4">
          <ShieldMark size={32} checked />
          <p>Saved {saved.count} {saved.count === 1 ? "item" : "items"} from {saved.merchant}. Its dates and where each one comes from are open below.</p>
        </motion.div>
      )}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas p-3 text-sm">
        {hasDemoRows(purchases)
          ? <p><strong className="font-normal">Demo data.</strong> Starter purchases and notices are made up. Anything tagged &quot;Your receipt&quot; came from a receipt you scanned. Everything lives only in this browser.</p>
          : <p>Everything here came from receipts you scanned and lives only in this browser. Reset demo brings the made-up starter examples back.</p>}
        <button type="button" onClick={resetDemo} className="w-fit shrink-0 whitespace-nowrap underline underline-offset-4">Reset demo</button>
      </div>

      <section aria-labelledby="attention-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h1 id="attention-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">
            {alerts.length === 0 ? "You're all caught up" : `${alerts.length} ${alerts.length === 1 ? "thing needs" : "things need"} your attention`}
          </h1>
          <Link href="/#scan" className="inline-flex h-[43px] items-center gap-2 rounded-md bg-ink px-4 text-sm text-white transition-[background-color,transform] duration-300 ease-ramp hover:bg-night-hover active:scale-[0.98]"><Icon name="shield-check" size={18} /> Scan a receipt</Link>
        </div>
        {alerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
            <p className="text-muted">Nothing is closing soon. Scan a receipt to track a new purchase.</p>
            <Link href="/#scan" className="mt-4 inline-flex h-[43px] items-center rounded-md bg-lime px-4 text-ink hover:bg-lime-hover">Scan a receipt</Link>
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

      {purchases.length > 0 && <SummaryTiles counts={summaryCounts(purchases, today)} />}

      <RecallRadar purchases={purchases} />

      <section aria-labelledby="purchases-title">
        <div className="mb-5 flex items-end justify-between gap-3">
          <h2 id="purchases-title" className="text-lead">Your purchases</h2>
          <Link href="/#scan" className="text-sm underline underline-offset-4">Scan another receipt</Link>
        </div>
        {purchases.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
            <p className="text-muted">No purchases yet. Scan a receipt and its return and warranty dates will line up here, each with its source.</p>
            <Link href="/#scan" className="mt-4 inline-flex h-[43px] items-center rounded-md bg-lime px-4 text-ink hover:bg-lime-hover">Scan a receipt</Link>
          </div>
        ) : (
          <>
            <PurchaseFilters filter={filter} query={query} counts={filterCounts} onFilter={setFilter} onQuery={setQuery} />
            {!filtering && !allGroups.some((g) => g.next) && <p className="mb-4 rounded-lg bg-canvas p-3 text-sm">No open deadlines. Every protection on file has closed or has no verified date. Open a purchase to see why.</p>}
            <p className="sr-only" role="status">{filtering ? `Showing ${visible.length} of ${purchases.length} purchases` : ""}</p>
            {filtering && visible.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
                <p className="text-muted">No purchases match. Try a different filter or search.</p>
                <button type="button" onClick={() => { setFilter("all"); setQuery(""); }} className="mt-4 inline-flex h-[43px] items-center rounded-md bg-ink px-4 text-white hover:bg-night-hover">Clear filters</button>
              </div>
            ) : (
            <PurchaseGroups groups={groups} today={today} savedId={saved?.receiptId ?? null} openId={saved?.firstId ?? null} onClaim={(purchaseId, reason) => setOpen({ purchaseId, reason })} />
            )}
          </>
        )}
      </section>

      {active && target && <ClaimSheet key={`${target.id}-${active.reason}`} purchase={target} reason={active.reason} onClose={() => { setOpen(null); setAutoClosed(true); }} />}
    </div>
    </MotionConfig>
  );
}
