"use client";

import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@/components/ui/Icon";

export const SHEET_LAYOUT_ID = "receipt-sheet";
const SHEET_HEIGHT = 320;
const CORNERS = ["left-2 top-2 border-l-2 border-t-2 rounded-tl-lg", "right-2 top-2 border-r-2 border-t-2 rounded-tr-lg", "bottom-2 left-2 border-b-2 border-l-2 rounded-bl-lg", "bottom-2 right-2 border-b-2 border-r-2 rounded-br-lg"];

interface Props {
  readonly fileName: string;
  readonly previewUrl: string | null;
  /** True only while the server is actually reading the file. */
  readonly scanning: boolean;
  readonly done: boolean;
}

/** The uploaded file itself. It shares a layout id with the idle receipt, so the drop morphs into this. */
export function ScanSheet({ fileName, previewUrl, scanning, done }: Props) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layoutId={SHEET_LAYOUT_ID}
      transition={{ type: "spring", stiffness: 210, damping: 26 }}
      className="relative w-full overflow-hidden rounded-xl border border-line bg-white shadow-sm"
      style={{ height: SHEET_HEIGHT, ["--scan-height" as string]: `${SHEET_HEIGHT - 48}px` }}
    >
      <motion.div className="flex h-full items-center justify-center p-4" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2, duration: 0.35 }}>
        {previewUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={previewUrl} alt="Preview of the receipt you uploaded" className="max-h-full max-w-full object-contain" />
          : <p className="flex items-center gap-2 text-muted"><Icon name="receipt" /> {fileName}</p>}
      </motion.div>

      {CORNERS.map((c) => (
        <span key={c} aria-hidden="true" className={`pointer-events-none absolute size-5 transition-colors duration-500 ${c} ${scanning || done ? "border-shield" : "border-line-strong"}`} />
      ))}

      {scanning && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 motion-safe:animate-scan-loop border-b-2 border-shield bg-gradient-to-b from-transparent via-shield/20 to-shield/45" />
      )}
      {done && (
        <motion.span aria-hidden="true" className="absolute right-8 top-8 inline-flex size-7 items-center justify-center rounded-full bg-shield text-white"
          initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }}>
          <Icon name="check" />
        </motion.span>
      )}
    </motion.div>
  );
}
