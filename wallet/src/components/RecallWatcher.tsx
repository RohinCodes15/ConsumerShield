"use client";

import { useRecallWatch } from "@/lib/watch";

/** Checks saved receipts for new recalls once a day, and says so in one quiet line. */
export function RecallWatcher() {
  const { state, checkNow } = useRecallWatch();
  return (
    <p className="mb-6 flex flex-wrap items-center justify-end gap-3 text-xs text-muted" aria-live="polite">
      {state === "checking" && "Checking your receipts for new recalls…"}
      {state === "done" && "Recalls checked today"}
      {state === "partial" && "Some items couldn't be checked for recalls right now."}
      {(state === "done" || state === "partial") && (
        <button type="button" onClick={checkNow} className="underline underline-offset-2">Check again</button>
      )}
    </p>
  );
}
