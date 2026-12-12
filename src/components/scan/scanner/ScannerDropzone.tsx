"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Icon } from "@/components/ui/Icon";
import { RECEIPT_ACCEPT, validateReceiptFile } from "./file";
import { prepareReceiptFile } from "./prepare";
import { ReceiptStack } from "./ReceiptStack";

const CORNERS = [
  { id: "tl", d: "M2 22V8a6 6 0 016-6h14", cls: "left-3 top-3" },
  { id: "tr", d: "M2 2h14a6 6 0 016 6v14", cls: "right-3 top-3" },
  { id: "bl", d: "M2 2v14a6 6 0 006 6h14", cls: "bottom-3 left-3" },
  { id: "br", d: "M22 2v14a6 6 0 01-6 6H2", cls: "bottom-3 right-3" },
] as const;

const primaryBtn = "inline-flex h-[51px] items-center justify-center gap-2 rounded-md bg-shield px-5 text-base text-white transition-[color,background-color,transform] duration-300 ease-ramp hover:bg-shield-hover active:scale-[0.98]";
const hasFiles = (e: DragEvent | React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

interface Props { readonly onFile: (file: File) => void; readonly onSample: () => void }

/** Idle stage: drop, paste or browse. Hover spreads the receipts, a file drag pulls them in and lights the corners. */
export function ScannerDropzone({ onFile, onSample }: Props) {
  const reduce = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const attempt = useRef(0);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const lightX = useMotionValue(0);
  const lightY = useMotionValue(0);
  const lightOpacity = useMotionValue(0);
  const lightTx = useTransform(lightX, (v) => v - 180);
  const lightTy = useTransform(lightY, (v) => v - 180);

  // Large photos are scaled down first, so the size limit applies to what would actually be uploaded.
  const accept = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const current = ++attempt.current;
    const early = validateReceiptFile(file, { imageSizeUnchecked: true });
    setError(early);
    setPreparing(!early);
    if (early) return;
    const prepared = await prepareReceiptFile(file).catch(() => file);
    if (current !== attempt.current) return; // a newer attempt owns the state now
    setPreparing(false);
    const problem = validateReceiptFile(prepared);
    setError(problem);
    if (!problem) onFile(prepared);
  }, [onFile]);

  // A drag anywhere over the page arms the zone, so it feels like it reaches for the file.
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => { if (hasFiles(e)) { depth += 1; setDragging(true); } };
    const leave = (e: DragEvent) => { if (hasFiles(e)) { depth = Math.max(0, depth - 1); if (depth === 0) setDragging(false); } };
    const end = () => { depth = 0; setDragging(false); };
    window.addEventListener("dragenter", enter); window.addEventListener("dragleave", leave);
    window.addEventListener("drop", end); window.addEventListener("dragend", end);
    return () => { window.removeEventListener("dragenter", enter); window.removeEventListener("dragleave", leave); window.removeEventListener("drop", end); window.removeEventListener("dragend", end); };
  }, []);

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (isTyping(e.target)) return;
      const file = e.clipboardData?.files?.[0];
      if (!file) return;
      e.preventDefault();
      void accept(file);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [accept]);

  const track = (e: React.PointerEvent) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || reduce) return;
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
    lightX.set(e.clientX - r.left);
    lightY.set(e.clientY - r.top);
  };
  const leaveStage = () => { setHovered(false); px.set(0); py.set(0); lightOpacity.set(0); };

  const active = hovered || focused;
  const armed = dragging;
  const headline = armed ? "Release to scan" : "Drop your receipt";

  return (
    <motion.div
      ref={stage}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { setHovered(true); if (!reduce) lightOpacity.set(1); } }}
      onPointerMove={track} onPointerLeave={leaveStage}
      onFocusCapture={() => setFocused(true)} onBlurCapture={() => setFocused(false)}
      onDragOver={(e) => { if (hasFiles(e)) e.preventDefault(); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void accept(e.dataTransfer.files?.[0]); }}
      animate={{ scale: armed ? 1.025 : 1 }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 22 }}
      className="relative overflow-hidden rounded-2xl"
    >
      <div aria-hidden="true" className={`absolute left-1/2 top-1/2 aspect-square w-[260%] -translate-x-1/2 -translate-y-1/2 motion-safe:animate-beam transition-opacity duration-500 ${armed ? "opacity-100" : active ? "opacity-70" : "opacity-35"}`}
        style={{ background: "conic-gradient(from 0deg, transparent 0 72%, rgb(47 75 255 / 0.9) 88%, transparent 100%)" }} />
      <div className="relative m-[1.5px] overflow-hidden rounded-[15px] bg-canvas px-4 pb-8 pt-10 sm:px-8">
        <div aria-hidden="true" className="bg-dots-fade pointer-events-none absolute inset-0 opacity-60" />
        <motion.div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 size-[360px] rounded-full bg-shield/15 blur-3xl" style={{ x: lightTx, y: lightTy, opacity: lightOpacity }} />
        {CORNERS.map((c) => (
          <svg key={c.id} aria-hidden="true" viewBox="0 0 24 24" className={`pointer-events-none absolute size-7 ${c.cls}`} fill="none" strokeWidth="2" strokeLinecap="round">
            <motion.path d={c.d} animate={{ pathLength: armed ? 1 : active ? 0.7 : 0.45, stroke: armed ? "var(--color-shield)" : "var(--color-line-strong)" }} transition={{ duration: reduce ? 0 : 0.4 }}
              style={armed ? { filter: "drop-shadow(0 0 6px rgb(47 75 255 / 0.7))" } : undefined} />
          </svg>
        ))}

        <ReceiptStack px={px} py={py} spread={active && !armed} pulled={armed} />

        <div className="relative mt-10 flex flex-col items-center gap-4 text-center">
          <div>
            <h3 className="text-card">{headline}</h3>
            <p className="mt-1 text-sm text-muted">JPG, PNG or PDF. You can paste a screenshot too.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <button type="button" onClick={() => input.current?.click()} className={primaryBtn}><Icon name="upload" /> Choose a receipt</button>
            <button type="button" onClick={onSample} className="inline-flex items-center gap-2 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink"><Icon name="scan" /> Scan a sample receipt</button>
          </div>
          <input ref={input} type="file" accept={RECEIPT_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Receipt file" onChange={(e) => { void accept(e.target.files?.[0]); e.target.value = ""; }} />
          <div aria-live="polite" className="min-h-5">{preparing && <p className="text-sm text-muted">Resizing your photo…</p>}{error && <p role="alert" className="text-sm text-danger">{error}</p>}</div>
          <p className="max-w-sm text-[13px] text-muted">Your upload is read once on the server and never saved. The sample receipt is made up.</p>
        </div>
      </div>
    </motion.div>
  );
}
