"use client";

import { motion } from "motion/react";
import type { PurchaseFilter } from "@/lib/dashboard-view";
import { SPRING } from "@/lib/motion";

const OPTIONS: readonly { readonly id: PurchaseFilter; readonly label: string }[] = [
  { id: "all", label: "All" }, { id: "open", label: "Open deadlines" }, { id: "soon", label: "Closing soon" }, { id: "expired", label: "Expired" }, { id: "recall", label: "Recall to read" },
];

interface Props { readonly filter: PurchaseFilter; readonly query: string; readonly counts: Readonly<Record<PurchaseFilter, number>>; readonly onFilter: (f: PurchaseFilter) => void; readonly onQuery: (q: string) => void }

export function PurchaseFilters({ filter, query, counts, onFilter, onQuery }: Props) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div role="group" aria-label="Filter purchases" className="flex flex-wrap gap-1.5">
        {OPTIONS.map((o) => {
          const on = o.id === filter;
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => onFilter(o.id)}
              className={`relative rounded-full px-3 py-1.5 text-sm transition-colors duration-150 ${on ? "text-ink" : "text-muted hover:text-ink"}`}>
              {on && <motion.span layoutId="filter-pill" transition={SPRING.layout} className="absolute inset-0 rounded-full bg-lime" aria-hidden="true" />}
              <span className="relative">{o.label} <span className="tabular opacity-70">{counts[o.id]}</span></span>
            </button>
          );
        })}
      </div>
      <input type="search" aria-label="Search purchases" placeholder="Search store or item" value={query} onChange={(e) => onQuery(e.target.value)}
        className="h-[38px] w-full rounded-md border border-line-strong bg-white px-3 text-sm placeholder:text-muted sm:w-64" />
    </div>
  );
}
