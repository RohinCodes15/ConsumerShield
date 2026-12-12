"use client";

import { buttonClass } from "@/components/Button";
import { EmptyState, ExampleBanner } from "@/components/Empty";
import { Icon } from "@/components/Icon";
import { useOpenReceipt } from "@/components/ReceiptList";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDay, formatMoney, todayIso } from "@/lib/dates";
import { startOfYear } from "@/lib/insights";
import { spent, type Purchase, type Reimbursement } from "@/lib/purchases";
import { usePurchases } from "@/lib/store";

const STATUS: Record<Reimbursement["status"], { label: string; style: string }> = {
  "to-submit": { label: "Not sent yet", style: "bg-warn-soft text-warn" },
  submitted: { label: "Waiting", style: "bg-shield-soft text-shield" },
  paid: { label: "Paid back", style: "bg-ok/10 text-ok" },
};

const sum = (list: Purchase[], f: (p: Purchase) => number) => list.reduce((s, p) => s + f(p), 0);

export default function TaxesPage() {
  const { purchases, ready } = usePurchases();
  const { openReceipt, sheet } = useOpenReceipt();
  if (!ready) return <p className="py-24 text-center text-muted">Loading…</p>;
  if (purchases.length === 0) return <EmptyState title="Nothing to track yet" />;

  const today = todayIso();
  const year = today.slice(0, 4);
  const thisYear = purchases.filter((p) => p.purchasedOn >= startOfYear(today));
  const medical = thisYear.filter((p) => p.category === "medical");
  const claims = purchases.filter((p) => p.category === "medical");
  const amount = (p: Purchase) => p.reimbursement?.amount ?? spent(p);
  const toSend = claims.filter((p) => (p.reimbursement?.status ?? "to-submit") === "to-submit");
  const waiting = claims.filter((p) => p.reimbursement?.status === "submitted");
  const paid = claims.filter((p) => p.reimbursement?.status === "paid");
  const premiums = sum(thisYear.filter((p) => p.category === "insurance"), spent);

  return (
    <div className="space-y-12">
      <ExampleBanner />
      <section aria-labelledby="taxes-title">
        <h1 id="taxes-title" className="text-[32px] leading-9 tracking-[-0.02em] sm:text-h2-md">Taxes &amp; claims</h1>
        <p className="mt-2 max-w-2xl text-muted">Medical and dental receipts are worth keeping. Many can be paid back from insurance, an HSA or an FSA, and large totals may count toward a tax deduction.</p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-canvas p-5"><dt className="text-sm text-muted">Medical &amp; dental in {year}</dt><dd className="mt-1 text-2xl tabular">{formatMoney(sum(medical, spent))}</dd></div>
          <div className="rounded-xl bg-canvas p-5"><dt className="text-sm text-muted">Still to claim</dt><dd className="mt-1 text-2xl tabular">{formatMoney(sum(toSend, amount) + sum(waiting, amount))}</dd></div>
          <div className="rounded-xl bg-canvas p-5"><dt className="text-sm text-muted">Insurance premiums in {year}</dt><dd className="mt-1 text-2xl tabular">{formatMoney(premiums)}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="claims-title">
        <h2 id="claims-title" className="text-lead">Claims</h2>
        {claims.length === 0 ? (
          <p className="mt-4 rounded-xl bg-canvas p-5 text-muted">Scan a dentist, doctor or pharmacy receipt and it shows up here, so you remember to claim it.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              {toSend.length} not sent · {waiting.length} waiting · {formatMoney(sum(paid, amount))} paid back so far. Tap one to update it.
            </p>
            <ul className="mt-4 space-y-2">
              {claims.map((p) => {
                const s = STATUS[p.reimbursement?.status ?? "to-submit"];
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => openReceipt(p.id)} className="flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-white p-4 text-left hover:bg-canvas/40">
                      <span><span className="block">{p.merchant}</span><span className="text-sm text-muted">{formatDay(p.purchasedOn)} · {p.items.map((i) => i.name).join(", ")}</span></span>
                      <span className="flex shrink-0 items-center gap-3 text-sm">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${s.style}`}>{s.label}</span>
                        <span className="tabular">{formatMoney(amount(p))}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="export-title">
        <h2 id="export-title" className="text-lead">Export</h2>
        <p className="mt-2 text-muted">A spreadsheet of your receipts for your records, a tax preparer or a claim form. It&apos;s made on this device.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => downloadCsv(`receipts-${year}.csv`, toCsv(thisYear))} className={buttonClass("primary", "md")}><Icon name="download" /> All of {year}</button>
          <button type="button" onClick={() => downloadCsv(`medical-${year}.csv`, toCsv(medical))} disabled={medical.length === 0} className={`${buttonClass("soft", "md")} disabled:opacity-50`}><Icon name="download" /> Medical &amp; dental only</button>
          <button type="button" onClick={() => downloadCsv("receipts-all.csv", toCsv(purchases))} className={buttonClass("soft", "md")}><Icon name="download" /> Everything</button>
        </div>
        <p className="mt-4 text-xs text-muted">Rules for HSAs, FSAs and deductions vary. Check with your plan or a tax professional. This isn&apos;t tax advice.</p>
      </section>
      {sheet}
    </div>
  );
}
