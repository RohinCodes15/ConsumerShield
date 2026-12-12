"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { buildDraft, buildWorkspace, type ClaimDetails } from "@/lib/claim-workspace";
import { todayIso } from "@/lib/dates";
import type { SavedClaim } from "@/lib/intel/claims";
import { CLAIM_EXPIRED_NOTE, CLAIM_PRIVATE_NOTE, CLAIM_SEND_NOTE, CLAIM_UNKNOWN_NOTE, EDIT_STALE_NOTE } from "@/lib/protection-copy";
import type { Purchase } from "@/lib/purchases";
import { ClaimCheckStep } from "./ClaimCheckStep";
import { ClaimEvidenceStep } from "./ClaimEvidenceStep";

const STEPS = ["Check", "Evidence", "Message"] as const;
const NO_DETAILS: ClaimDetails = { reference: "", identifiers: "", problem: "" };
const SPRING = { duration: 0.24, ease: [0.16, 1, 0.3, 1] } as const;
const SLIDE = 24;

interface Props {
  readonly purchase: Purchase;
  readonly claim: SavedClaim;
  readonly sent: boolean;
  /** Called after the message is copied, so the purchase can show "Claim drafted". Only a status is kept, never the text. */
  readonly onCopied: () => void;
  readonly onMarkSent: () => void;
  readonly onChangeRequest: () => void;
}

/**
 * Check the rules, gather evidence, then copy a message. Everything typed or ticked here lives in this component only:
 * closing the dialog discards it, and nothing is written to storage.
 */
export function ClaimWorkspace({ purchase, claim, sent, onCopied, onMarkSent, onChangeRequest }: Props) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [details, setDetails] = useState<ClaimDetails>(NO_DETAILS);
  const [edited, setEdited] = useState<string | null>(null);
  const [staleEdit, setStaleEdit] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const panel = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const workspace = buildWorkspace(purchase, claim, todayIso());
  const message = edited ?? buildDraft(purchase, claim, details);

  const go = (next: number) => {
    if (next === step) return;
    setDirection(next > step ? 1 : -1);
    moveFocus.current = true;
    setStep(next);
  };
  const changeDetails = (next: ClaimDetails) => {
    setDetails(next);
    setCopy("idle");
    if (edited !== null) setStaleEdit(true);
  };
  const toggle = (id: string, checked: boolean) => setTicked((prev) => new Set(checked ? [...prev, id] : [...prev].filter((x) => x !== id)));

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopy("copied");
      onCopied();
    } catch {
      setCopy("failed");
    }
  };

  return (
    <div className="space-y-5">
      <nav aria-label="Claim steps">
        <ol className="relative flex">
          <span aria-hidden="true" className="absolute left-0 right-0 top-[15px] h-px bg-line" />
          <motion.span aria-hidden="true" className="absolute left-0 right-0 top-[15px] h-px origin-left bg-ink" initial={false} animate={{ scaleX: step / (STEPS.length - 1) }} transition={SPRING} />
          {STEPS.map((name, i) => (
            <li key={name} className="relative flex-1 first:text-left last:text-right [&:not(:first-child):not(:last-child)]:text-center">
              <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => go(i)}
                className="inline-flex flex-col items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-shield">
                <span aria-hidden="true" className={`tabular grid size-[26px] place-items-center rounded-full border text-xs transition-colors duration-300 ${i <= step ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-muted"}`}>{i + 1}</span>
                <span className={i === step ? "text-ink" : "text-muted"}>{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div key={step} ref={panel} tabIndex={-1} role="group" aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} custom={direction} className="outline-none"
          variants={{ enter: (d: number) => ({ x: d * SLIDE, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d: number) => ({ x: -d * SLIDE, opacity: 0 }) }}
          initial="enter" animate="center" exit="exit" transition={SPRING}
          onAnimationComplete={(definition) => { if (definition === "center" && moveFocus.current) { moveFocus.current = false; panel.current?.focus(); } }}>
          {step === 0 && <ClaimCheckStep workspace={workspace} />}
          {step === 1 && <ClaimEvidenceStep workspace={workspace} ticked={ticked} details={details} onTick={toggle} onDetails={changeDetails} />}
          {step === 2 && (
            <div className="space-y-4 text-sm">
              {workspace.tone !== "open" && <p className="rounded-lg bg-canvas p-3">{workspace.tone === "expired" ? CLAIM_EXPIRED_NOTE : CLAIM_UNKNOWN_NOTE}</p>}
              <div>
                <label htmlFor="claim-message" className="mb-2 block text-muted">Your message. Edit it if you like.</label>
                <textarea id="claim-message" value={message} onChange={(e) => { setEdited(e.target.value); setCopy("idle"); }} rows={8}
                  className="field-sizing-content max-h-[40vh] w-full resize-y rounded-lg border border-line bg-canvas p-3 leading-6" />
                {edited !== null && staleEdit && <p className="mt-2 rounded-lg bg-warn-soft p-3 text-warn">{EDIT_STALE_NOTE}</p>}
                {edited !== null && <button type="button" onClick={() => { setEdited(null); setStaleEdit(false); setCopy("idle"); }} className="mt-2 text-sm underline underline-offset-4">Rebuild from my details</button>}
              </div>
              <p className="text-xs text-muted">{CLAIM_PRIVATE_NOTE}</p>
              <p className="rounded-lg bg-canvas p-3 text-xs text-muted">{CLAIM_SEND_NOTE}</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <button type="button" onClick={copyMessage} className="inline-flex h-[43px] w-full items-center justify-center gap-2 rounded-md bg-shield px-4 text-white transition-[color,background-color,transform] duration-300 ease-ramp hover:bg-shield-hover active:scale-[0.98] sm:w-auto">
                  <Icon name="copy" /> Copy message
                </button>
                {sent ? <span className="inline-flex items-center gap-1.5 text-ok"><Icon name="check" /> Marked as sent</span> : <button type="button" onClick={onMarkSent} className="underline underline-offset-4">Mark as sent</button>}
              </div>
              <p aria-live="polite" className="min-h-5">
                {copy === "copied" && <span className="text-ok">Copied. Paste it into an email or the store&apos;s help form.</span>}
                {copy === "failed" && <span className="text-danger">Copy didn&apos;t work in this browser. Select the message text and copy it by hand.</span>}
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <div className="flex items-center gap-4 whitespace-nowrap">
          {step > 0 && <button type="button" onClick={() => go(step - 1)} className="rounded-md underline underline-offset-4">Back</button>}
          <button type="button" onClick={onChangeRequest} className="text-muted underline underline-offset-4">Change request</button>
        </div>
        {step < STEPS.length - 1 && (
          <button type="button" onClick={() => go(step + 1)} className="inline-flex h-[43px] items-center whitespace-nowrap rounded-md bg-ink px-4 text-white hover:bg-night-hover">Continue to {STEPS[step + 1].toLowerCase()}</button>
        )}
      </div>
    </div>
  );
}
