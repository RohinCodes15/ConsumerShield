import type { SummaryCounts } from "@/lib/dashboard-view";
import { AnimatedNumber } from "./AnimatedNumber";

interface Tile { readonly id: string; readonly label: string; readonly note: string; readonly value: number; readonly tone: string }

/** Four real counts. No score, no money saved, nothing that is not derived from the saved purchases. */
export function SummaryTiles({ counts }: { readonly counts: SummaryCounts }) {
  const tiles: readonly Tile[] = [
    { id: "purchases", label: "Purchases", note: `from ${counts.receipts} ${counts.receipts === 1 ? "receipt" : "receipts"}`, value: counts.purchases, tone: "bg-white" },
    { id: "open", label: "Open deadlines", note: "a return or warranty date still ahead", value: counts.openDeadlines, tone: counts.openDeadlines > 0 ? "bg-lime-soft" : "bg-white" },
    { id: "soon", label: "Closing within 7 days", note: "the next date is close", value: counts.closingSoon, tone: counts.closingSoon > 0 ? "bg-warn-soft" : "bg-white" },
    { id: "recall", label: "Recall notices to read", note: "possible or listed matches", value: counts.recallToRead, tone: counts.recallToRead > 0 ? "bg-warn-soft" : "bg-white" },
  ];
  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.id} className={`rounded-xl border border-line p-4 ${t.tone}`}>
          <p className="text-[40px] leading-[44px] tracking-[-0.02em]"><AnimatedNumber value={t.value} testId={`count-${t.id}`} /></p>
          <p className="mt-2 text-sm">{t.label}</p>
          <p className="text-xs text-muted">{t.note}</p>
        </div>
      ))}
    </section>
  );
}
