"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { formatDay } from "@/lib/dates";
import {
  CPSC_LINK_TEXT, FDA_LINK_TEXT, FDA_NOTE, HAZARD_LABEL, LISTED_NOTE, POSSIBLE_NOTE, RECALL_STATE_LABEL, REMEDY_LABEL, type RadarState,
} from "@/lib/protection-copy";
import type { Purchase } from "@/lib/purchases";
import { effectiveLevel, radarState, stateNote, type SavedRecall } from "@/lib/recall-radar";

export type CheckStatus =
  | { readonly phase: "checking" }
  | { readonly phase: "done" | "unavailable" | "rate-limited" | "error"; readonly message: string };

const CHIP: Record<RadarState, string> = {
  listed: "bg-danger-soft text-danger", possible: "bg-warn-soft text-warn", none: "bg-canvas text-ink",
  incomplete: "border border-dashed border-line-strong bg-white text-muted", unavailable: "border border-dashed border-line-strong bg-white text-muted",
  skipped: "border border-dashed border-line-strong bg-white text-muted", unchecked: "border border-dashed border-line-strong bg-white text-muted", demo: "bg-canvas text-muted",
};
const RAIL: Record<RadarState, string> = {
  listed: "border-l-danger", possible: "border-l-warn", none: "border-l-ink", incomplete: "border-l-line-strong", unavailable: "border-l-line-strong",
  skipped: "border-l-line-strong", unchecked: "border-l-line-strong", demo: "border-l-line-strong",
};

function Notice({ notice }: { readonly notice: SavedRecall }) {
  const level = effectiveLevel(notice);
  const fda = notice.source === "fda";
  return (
    <li className="space-y-2 rounded-lg bg-canvas p-4">
      <p className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs ${level === "listed" ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn"}`}>{RECALL_STATE_LABEL[level]}</span>
        <span className="text-xs text-muted">{fda ? "FDA" : "CPSC"} {notice.noticeId ? `${notice.noticeId}, ` : ""}published {formatDay(notice.publishedOn)}</span>
      </p>
      <p className="text-base">{notice.title}</p>
      <p>{level === "listed" ? LISTED_NOTE : POSSIBLE_NOTE}</p>
      {fda && <p className="text-muted">{FDA_NOTE}</p>}
      {notice.hazard && <p><span className="text-muted">{HAZARD_LABEL}: </span>{notice.hazard}</p>}
      {notice.remedy && <p><span className="text-muted">{REMEDY_LABEL}: </span>{notice.remedy}</p>}
      {notice.evidence && notice.evidence.length > 0 && (
        <div>
          <p className="text-muted">Why this match</p>
          <ul className="list-disc pl-5">{notice.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      <a href={notice.url} target="_blank" rel="noopener noreferrer" className="inline-block underline underline-offset-4">{fda ? FDA_LINK_TEXT : CPSC_LINK_TEXT}</a>
    </li>
  );
}

/** One saved product: its state on the radar, the official evidence behind it, and a re-check for this product alone. */
export function RecallCard({ purchase, status, onRecheck }: { readonly purchase: Purchase; readonly status: CheckStatus | undefined; readonly onRecheck: () => void }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const nameId = useId();
  const state = radarState(purchase);
  const prot = purchase.protection;
  const checking = status?.phase === "checking";
  const note = stateNote(purchase);
  const checkedLine = prot?.recallCheckedOn ? `Checked ${formatDay(prot.recallCheckedOn)}` : "No check date saved";
  return (
    <article aria-labelledby={nameId} className={`rounded-xl border border-l-4 border-line bg-white ${RAIL[state]}`}>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <h3 className="min-w-0 flex-1 text-base">
          <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}
            className="w-full space-y-1 rounded-md text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-shield">
            <span id={nameId} data-product className="block">{purchase.item}</span>
            <span className="block text-sm text-muted">{purchase.merchant}, bought {formatDay(purchase.purchasedOn)}</span>
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${CHIP[state]}`}>{RECALL_STATE_LABEL[state]}</span>
              {prot && <span className="text-muted">{checkedLine}</span>}
            </span>
          </button>
        </h3>
        {prot && (
          <button type="button" onClick={onRecheck} disabled={checking} aria-busy={checking}
            className="inline-flex h-[43px] shrink-0 items-center justify-center self-start rounded-md bg-canvas px-4 text-sm hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shield disabled:opacity-60">
            {checking ? "Checking…" : "Re-check this product"}
          </button>
        )}
      </div>
      <p role="status" className="px-4 pb-3 text-sm text-muted empty:hidden">
        {status?.phase === "checking" ? `Checking the official recall lists for ${purchase.item}…` : status?.message}
      </p>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panelId} key="panel" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            <div className="space-y-3 border-t border-line p-4 text-sm">
              {prot && prot.recalls.length > 0 && <ul className="space-y-3">{prot.recalls.map((r) => <Notice key={r.noticeId ?? r.url} notice={r} />)}</ul>}
              {prot?.recalls.length ? (prot.recallPartial ? <p className="text-muted">One official source did not answer, so this check is incomplete.</p> : null) : null}
              {note && <p>{note}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
