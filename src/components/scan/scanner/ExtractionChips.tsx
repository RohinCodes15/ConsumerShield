"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatDay } from "@/lib/dates";
import { formatCents } from "@/lib/intel/money";
import type { ReceiptDraft } from "@/lib/intel/schema";

const VISIBLE_MS = 2400;
const MAX_ITEMS = 4;

/** Real extracted values only. A field the reader could not find gets no chip. */
export function chipsFor(draft: ReceiptDraft): readonly string[] {
  return [
    ...(draft.merchant ? [draft.merchant] : []),
    ...(draft.purchaseDate ? [formatDay(draft.purchaseDate)] : []),
    ...draft.items.slice(0, MAX_ITEMS).map((i) => `${i.name} ${formatCents(i.totalCents)}`),
    ...(draft.totalCents !== null ? [`Total ${formatCents(draft.totalCents)}`] : []),
  ];
}

/** The values fly out of the receipt toward the editable form, then dissolve into it. */
export function ExtractionChips({ draft }: { readonly draft: ReceiptDraft }) {
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setVisible(false), VISIBLE_MS); return () => window.clearTimeout(t); }, []);
  const chips = chipsFor(draft);
  if (reduce || chips.length === 0) return null;
  return (
    <AnimatePresence>
      {visible && (
        <motion.ul aria-hidden="true" className="mb-4 flex flex-wrap gap-2" exit={{ opacity: 0, y: -10, transition: { duration: 0.4 } }}
          initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.09 } } }}>
          {chips.map((c, i) => (
            <motion.li key={`${c}-${i}`} className="max-w-full truncate rounded-full border border-shield/30 bg-shield-soft px-3 py-1 text-sm text-shield"
              variants={{ hidden: { opacity: 0, x: -120, scale: 0.5 }, show: { opacity: 1, x: 0, scale: 1 } }} transition={{ type: "spring", stiffness: 230, damping: 20 }}>
              {c}
            </motion.li>
          ))}
        </motion.ul>
      )}
    </AnimatePresence>
  );
}
