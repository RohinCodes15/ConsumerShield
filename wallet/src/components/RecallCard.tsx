import { formatDay } from "@/lib/dates";
import type { RecallMatch } from "@/lib/recalls";
import { Icon } from "./Icon";

/** One official recall notice that may match an item. */
export function RecallCard({ recall }: { recall: RecallMatch }) {
  return (
    <div className="rounded-lg border border-danger/25 bg-danger-soft p-4 text-sm">
      <p className="flex items-start gap-2 text-danger">
        <span className="mt-0.5 shrink-0"><Icon name="alert" /></span>
        <span>{recall.title}</span>
      </p>
      <dl className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Hazard</dt><dd>{recall.hazard}</dd>
        <dt className="text-muted">What to do</dt><dd>{recall.remedy}</dd>
        <dt className="text-muted">Source</dt><dd>{recall.reference}, {formatDay(recall.date)}</dd>
      </dl>
      <p className="mt-3 text-xs text-muted">This is a possible match by name. Check that the brand, model or lot number matches yours.</p>
      <a href={recall.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm underline underline-offset-4">
        Read the official notice<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
