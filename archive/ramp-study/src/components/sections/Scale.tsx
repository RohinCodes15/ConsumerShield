"use client";

import { useId, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { DottedGlobe } from "./DottedGlobe";

const SAMPLE_BILL = 7500;
const OFFICES = [
  { city: "Lisbon", amount: "€52,000", cls: "left-[6%] top-[22%]" },
  { city: "Osaka", amount: "¥640,000", cls: "right-[4%] top-[34%]" },
  { city: "Austin", amount: "$48,000", cls: "left-[14%] bottom-[18%]" },
];

function WorkflowCard() {
  const id = useId();
  const [threshold, setThreshold] = useState(5000);
  const needsApproval = SAMPLE_BILL >= threshold;
  return (
    <article className="relative h-[520px] overflow-hidden rounded-xl bg-canvas p-6 sm:p-10">
      <div aria-hidden="true" className="bg-dots absolute inset-0 opacity-40" />
      <ol className="relative mx-auto mt-6 max-w-[420px] space-y-5">
        <li className="flex items-center gap-3"><span aria-hidden="true" className="flex size-9 items-center justify-center rounded-md bg-[#5b7fd6] text-white">✉</span><span className="rounded-lg bg-white px-4 py-3 shadow-sm">When a bill is created</span></li>
        <li className="flex flex-wrap items-center gap-2 pl-12">
          <span>If the</span><span className="rounded-lg bg-white px-3 py-2 shadow-sm">Amount</span><span>is at least</span>
          <label htmlFor={id} className="sr-only">Approval threshold in dollars</label>
          <span className="flex items-center rounded-lg bg-white px-3 py-2 shadow-sm">$
            <input id={id} type="number" min={0} step={500} value={threshold} onChange={(e) => setThreshold(Math.max(0, Number(e.target.value) || 0))}
              className="tabular ml-1 w-20 bg-transparent outline-none" />
          </span>
        </li>
        <li className="pl-12" aria-live="polite">
          <span className={`inline-block rounded-lg px-4 py-3 transition-colors duration-300 ${needsApproval ? "bg-lime" : "bg-white shadow-sm"}`}>
            {needsApproval ? "Route to the finance lead for approval" : "Approve automatically"}
          </span>
          <p className="mt-2 text-sm text-muted">Sample bill: ${SAMPLE_BILL.toLocaleString("en-US")}</p>
        </li>
      </ol>
    </article>
  );
}

function GlobeCard() {
  return (
    <article className="relative flex h-[520px] items-center justify-center overflow-hidden rounded-xl bg-canvas">
      <DottedGlobe />
      {OFFICES.map((o) => (
        <p key={o.city} className={`absolute flex gap-3 rounded-md bg-white px-3 py-2 text-[11px] shadow-sm ${o.cls}`}>
          <span className="uppercase tracking-wide">{o.city}</span><span className="tabular text-muted">{o.amount}</span>
        </p>
      ))}
    </article>
  );
}

export function Scale() {
  return (
    <section aria-labelledby="scale-heading" className="container-page pb-28">
      <Reveal className="text-center">
        <h2 id="scale-heading" className="text-[34px] leading-10 tracking-[-0.02em] sm:text-h2 sm:leading-[50px]">Scale the team.<br /><span className="text-muted">Shrink the paperwork.</span></h2>
        <p className="mt-4 text-lg text-muted">You had a bureaucracy. Now you have a business again.</p>
      </Reveal>
      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        <Reveal><WorkflowCard /></Reveal>
        <Reveal delay={0.1}><GlobeCard /></Reveal>
      </div>
    </section>
  );
}
