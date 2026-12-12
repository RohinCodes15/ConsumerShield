"use client";

import type { Next } from "@/lib/handoff";
import { formatDay } from "@/lib/dates";
import type { ItemProtection, ProtectionResult } from "@/lib/intel/protect";
import type { ProtectionStatus, ReturnResult, SourceRef, WarrantyResult } from "@/lib/intel/policy";
import { Icon } from "@/components/ui/Icon";

const CHIP: Record<ProtectionStatus, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "bg-ok-soft text-ok" },
  estimated: { label: "Estimate", cls: "bg-warn-soft text-warn" },
  unknown: { label: "Unknown", cls: "bg-canvas text-muted" },
  expired: { label: "Expired", cls: "bg-canvas text-muted" },
};

function Chip({ status }: { status: ProtectionStatus }) {
  const c = CHIP[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs ${c.cls}`}>{c.label}</span>;
}

function Source({ source, caveats }: { source: SourceRef | null; caveats: readonly string[] }) {
  if (!source && caveats.length === 0) return null;
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-muted underline underline-offset-4">Where this comes from</summary>
      <div className="mt-2 space-y-2 text-muted">
        {source && (
          <p>
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Official policy page</a>
            {" "}read on {formatDay(source.retrievedOn)}. {source.effectiveOn ? `Effective ${formatDay(source.effectiveOn)}.` : "The page shows no effective date."}
            {source.quote && <> It says: &ldquo;{source.quote}&rdquo;</>}
          </p>
        )}
        {caveats.length > 0 && <ul className="list-disc pl-5">{caveats.map((c) => <li key={c}>{c}</li>)}</ul>}
      </div>
    </details>
  );
}

const daysText = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

function ReturnBlock({ r, merchant, itemName }: { r: ReturnResult; merchant: string; itemName?: string }) {
  return (
    <section aria-label={itemName ? `Return details for ${itemName}` : "Return window"} className="rounded-xl border border-line bg-white p-4">
      <p className="flex flex-wrap items-center gap-2">
        <Icon name="clock" />
        <span className="text-base">
          {r.deadline === null ? `Return window at ${merchant}` : r.status === "expired" ? `Return window closed ${formatDay(r.deadline)}` : `Return by ${formatDay(r.deadline)}`}
        </span>
        <Chip status={r.status} />
        {r.daysLeft !== null && r.status !== "expired" && <span className="text-sm text-muted">{daysText(r.daysLeft)} left</span>}
      </p>
      <p className="mt-1 text-sm text-muted">{r.basis}</p>
      <Source source={r.source} caveats={r.caveats} />
    </section>
  );
}

function WarrantyLine({ w }: { w: WarrantyResult }) {
  return (
    <div className="text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <Icon name="shield-check" />
        <span>{w.endsOn === null ? "Warranty" : w.status === "expired" ? `Warranty ended ${formatDay(w.endsOn)}` : `Warranty until ${formatDay(w.endsOn)}`}</span>
        <Chip status={w.status} />
      </p>
      <p className="mt-1 text-muted">{w.basis}</p>
      <Source source={w.source} caveats={w.caveats} />
    </div>
  );
}

function RecallBlock({ item, onRetry }: { item: ItemProtection; onRetry: () => void }) {
  const rc = item.recall;
  if (rc.status === "unavailable") {
    return (
      <div className="rounded-lg border border-dashed border-line-strong p-3 text-sm">
        <p className="flex items-center gap-2"><Icon name="alert" /> Recall check unavailable</p>
        <p className="mt-1 text-muted">{rc.reason}</p>
        <button type="button" onClick={onRetry} className="mt-2 underline underline-offset-4">Try the check again</button>
      </div>
    );
  }
  if (rc.status === "skipped") return <p className="rounded-lg bg-canvas p-3 text-sm text-muted">Not checked for recalls. {rc.reason}</p>;

  const top = rc.matches[0];
  if (!top) {
    return (
      <div className="rounded-lg bg-canvas p-3 text-sm">
        <p>No recall notice matched this item</p>
        <p className="mt-1 text-muted">Searched {rc.checked.join(" and ")}{rc.partial ? " (one source did not respond)" : ""}. This is not proof the product is safe. Receipt names are often abbreviated, and a model number helps.</p>
      </div>
    );
  }
  const listed = top.level === "listed";
  return (
    <div className={`rounded-lg p-3 text-sm ${listed ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}>
      <p className="flex items-center gap-2"><Icon name="alert" /> {listed ? "Your product identifier is listed in a recall notice" : "Possible match, not confirmed"}</p>
      <ul className="mt-2 space-y-3 text-ink">
        {rc.matches.map((m) => (
          <li key={`${m.notice.source}-${m.notice.id}`}>
            <a href={m.notice.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{m.notice.title}</a>
            <span className="text-muted"> ({m.notice.source === "cpsc" ? "CPSC" : "FDA"}, {formatDay(m.notice.publishedOn)}, {m.level === "listed" ? "identifier listed" : "possible"})</span>
            {m.notice.hazard && <p className="mt-0.5 text-muted">{m.notice.hazard}</p>}
            {m.notice.remedy && <p className="mt-0.5">Remedy offered: {m.notice.remedy}</p>}
            <details className="mt-1"><summary className="cursor-pointer text-muted underline underline-offset-4">Why this match</summary>
              <ul className="mt-1 list-disc pl-5 text-muted">{m.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
            </details>
          </li>
        ))}
      </ul>
      <p className="mt-2">{listed ? "Recalls often cover only some units. Check the serial number or date code listed in the notice." : "Some product details match. Verify the exact model, barcode, lot and date in the notice."}</p>
    </div>
  );
}

interface Props { readonly result: ProtectionResult; readonly canClaim: boolean; readonly onSave: (next?: Next) => void; readonly onRetry: () => void; readonly onRestart: () => void }

export function ProtectionResults({ result, canClaim, onSave, onRetry, onRestart }: Props) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg">{result.merchant}, {formatDay(result.purchaseDate)}</h3>
        <p className="mt-1 text-sm text-muted">Protection results from official sources, using the details you confirmed.</p>
      </div>
      <ReturnBlock r={result.returns} merchant={result.merchant} />
      <ul className="space-y-4">
        {result.items.map((it, index) => (
          <li key={index} className="space-y-3 rounded-xl border border-line bg-white p-4">
            <p className="text-base">{it.name}</p>
            <RecallBlock item={it} onRetry={onRetry} />
            {it.returns && <ReturnBlock r={it.returns} merchant={result.merchant} itemName={it.name} />}
            <WarrantyLine w={it.warranty} />
          </li>
        ))}
      </ul>
      {result.notChecked > 0 && <p className="text-sm text-muted">{result.notChecked} more items were not checked. We check up to 12 per receipt.</p>}
      <p className="text-xs text-muted">
        Recalls come from the U.S. Consumer Product Safety Commission (and openFDA for food). Policies come from the pages linked above and may have changed. Nothing here is a guarantee of a refund, replacement or safety.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => onSave()} className="inline-flex h-[51px] items-center justify-center rounded-md bg-lime px-5 text-base text-ink transition-[color,background-color,transform] duration-300 ease-ramp hover:bg-lime-hover active:scale-[0.98]">Save to my dashboard</button>
        <button type="button" onClick={onRestart} className="text-sm underline underline-offset-4">Scan another</button>
      </div>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        <span>Or save and go straight to</span>
        {canClaim && <button type="button" onClick={() => onSave("claim")} className="text-ink underline underline-offset-4">Save and build a claim</button>}
        <button type="button" onClick={() => onSave("radar")} className="text-ink underline underline-offset-4">Save and see Recall Radar</button>
      </p>
    </div>
  );
}
