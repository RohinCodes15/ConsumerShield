"use client";

import { useId, useState, type FormEvent } from "react";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Status = "idle" | "invalid" | "done";

/** Email capture pill. Validates client-side only; nothing is transmitted. */
export function EmailForm({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const id = useId();
  const [status, setStatus] = useState<Status>("idle");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setStatus(EMAIL.test(value) ? "done" : "invalid");
  }

  const shell = tone === "dark" ? "border-white/15 bg-white/5" : "border-line bg-canvas";
  const field = tone === "dark" ? "text-white placeholder:text-white/55" : "text-ink placeholder:text-muted";

  return (
    <div className={className}>
      <form onSubmit={onSubmit} noValidate
        className={`flex w-full max-w-[500px] flex-col items-stretch gap-2 rounded-lg border p-1 max-lg:border-0 max-lg:bg-transparent max-lg:p-0 lg:max-w-[450px] lg:flex-row lg:items-center ${shell}`}>
        <label htmlFor={id} className="sr-only">Work email</label>
        <input id={id} name="email" type="email" autoComplete="email" placeholder="What’s your work email?"
          aria-invalid={status === "invalid"} aria-describedby={`${id}-msg`}
          className={`h-12 min-w-0 flex-1 max-lg:flex-none bg-transparent px-5 text-base outline-none max-lg:rounded-lg max-lg:border max-lg:text-center lg:h-auto ${tone === "dark" ? "max-lg:border-white/15 max-lg:bg-white/5" : "max-lg:border-line max-lg:bg-canvas"} ${field}`} />
        <button type="submit"
          className="h-12 shrink-0 rounded-md lg:h-[52px] bg-lime px-5 text-base text-ink transition-colors duration-300 ease-ramp hover:bg-lime-hover">
          Get started for free
        </button>
      </form>
      <p id={`${id}-msg`} role="status" aria-live="polite"
        className={`mt-2 min-h-5 text-sm ${status === "invalid" ? "text-[#c2410c]" : tone === "dark" ? "text-white/70" : "text-muted"}`}>
        {status === "invalid" && "Enter a valid work email, like name@company.com."}
        {status === "done" && "Thanks — this is a design study, so nothing was sent."}
      </p>
    </div>
  );
}
