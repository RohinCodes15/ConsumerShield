import { formatDay, formatMoney } from "@/lib/dates";
import type { ClaimReason, Purchase } from "@/lib/purchases";
import { RECALL_STATE_LABEL } from "@/lib/protection-copy";
import { radarState, stateNote } from "@/lib/recall-radar";
import { removePurchase } from "@/lib/store";
import { deriveTimeline, nextDeadline } from "@/lib/timeline";
import { Icon } from "@/components/ui/Icon";
import { ProtectionTimeline } from "./ProtectionTimeline";

/** One purchase: the next deadline stays visible when closed, and the timeline with its evidence opens beneath. */
export function PurchaseCard({ purchase, today, defaultOpen = false, onClaim }: { purchase: Purchase; today: string; defaultOpen?: boolean; onClaim: (purchaseId: string, reason: ClaimReason) => void }) {
  const prot = purchase.protection;
  const next = nextDeadline(deriveTimeline(purchase, today));
  return (
    <li>
      <details open={defaultOpen || undefined} className="group rounded-xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 marker:hidden">
          <span className="min-w-0">
            <span className="block text-base">{purchase.item}</span>
            <span className="block text-sm text-muted">{purchase.merchant} · {formatDay(purchase.purchasedOn)}</span>
            <span className="mt-1 block text-sm">{next ? `${next.title}: ${next.summary}` : <span className="text-muted">No open deadlines</span>}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {purchase.claim && <span className="rounded-full bg-canvas px-2 py-0.5 text-xs">{purchase.claim.sent ? "Claim sent" : "Claim drafted"}</span>}
            <span className="hidden rounded-full bg-canvas px-2 py-0.5 text-xs text-muted sm:inline">{prot ? "Your receipt" : "Demo"}</span>
            <span className="tabular text-sm">{formatMoney(purchase.price)}</span>
          </span>
        </summary>
        <div className="space-y-4 border-t border-line p-4 text-sm">
          <ProtectionTimeline purchase={purchase} today={today} />
          {prot && <p className="text-muted">{radarState(purchase) === "listed" || radarState(purchase) === "possible" ? `${RECALL_STATE_LABEL[radarState(purchase)]}. See Recall Radar above.` : stateNote(purchase)}</p>}
          {prot?.claims?.[0] && (
            <button type="button" onClick={() => onClaim(purchase.id, prot.claims![0].kind)} className="mr-5 inline-flex h-[43px] items-center rounded-md bg-ink px-4 text-white hover:bg-night-hover">Build a claim</button>
          )}
          <button type="button" onClick={() => removePurchase(purchase.id)} className="inline-flex items-center gap-1.5 text-muted underline underline-offset-4 hover:text-danger">
            <Icon name="trash" /> Remove this purchase
          </button>
        </div>
      </details>
    </li>
  );
}
