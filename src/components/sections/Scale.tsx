"use client";

import { useId, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";

const SAMPLE_DAYS_LEFT = 6;
const FACTS: { text: string; value: string; cls: string; icon: IconName }[] = [
  { text: "Stored on", value: "this device", cls: "left-[6%] top-[22%]", icon: "check" },
  { text: "Sent to stores", value: "never", cls: "right-[4%] top-[34%]", icon: "check" },
  { text: "Account needed", value: "none", cls: "left-[14%] bottom-[18%]", icon: "check" },
];

function AlertTimingCard() {
  const id = useId();
  const [days, setDays] = useState(7);
  const alerts = SAMPLE_DAYS_LEFT <= days;
  return (
    <article className="relative h-[520px] overflow-hidden rounded-xl bg-canvas p-6 sm:p-10">
      <div aria-hidden="true" className="bg-dots absolute inset-0 opacity-40" />
      <ol className="relative mx-auto mt-6 max-w-[420px] space-y-5">
        <li className="flex items-center gap-3"><span aria-hidden="true" className="flex size-9 items-center justify-center rounded-md bg-shield text-white"><Icon name="receipt" /></span><span className="rounded-lg bg-white px-4 py-3 shadow-sm">When a purchase has a return window</span></li>
        <li className="flex flex-wrap items-center gap-2 pl-12">
          <span>If it closes within</span>
          <label htmlFor={id} className="sr-only">Days before the window closes</label>
          <span className="flex items-center rounded-lg bg-white px-3 py-2 shadow-sm">
            <input id={id} type="number" min={0} max={60} value={days} onChange={(e) => setDays(Math.min(60, Math.max(0, Number(e.target.value) || 0)))}
              className="tabular w-12 bg-transparent outline-none" />
            <span className="ml-1 text-muted">days</span>
          </span>
        </li>
        <li className="pl-12" aria-live="polite">
          <span className={`inline-block rounded-lg px-4 py-3 transition-colors duration-300 ${alerts ? "bg-shield text-white" : "bg-white shadow-sm"}`}>
            {alerts ? "Show it at the top of the dashboard" : "Stay quiet for now"}
          </span>
          <p className="mt-2 text-sm text-muted">Sample: a return window with {SAMPLE_DAYS_LEFT} days left.</p>
          <p className="mt-6 max-w-xs text-xs text-muted">Preview only. The demo dashboard uses a fixed 14 days for returns and 30 for warranties.</p>
        </li>
      </ol>
    </article>
  );
}

function PrivacyCard() {
  return (
    <article className="relative flex h-[520px] items-center justify-center overflow-hidden rounded-xl bg-canvas">
      <div aria-hidden="true" className="bg-dots absolute inset-0 opacity-50" />
      <span aria-hidden="true" className="relative flex size-40 items-center justify-center rounded-full bg-white text-shield shadow-sm"><Icon name="shield-check" size={88} /></span>
      <ul className="contents">
        {FACTS.map((f) => (
          <li key={f.text} className={`absolute flex items-center gap-3 rounded-md bg-white px-3 py-2 text-xs shadow-sm ${f.cls}`}>
            <span className="text-ok"><Icon name={f.icon} /></span>
            <span className="text-muted">{f.text}</span><span>{f.value}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function Scale() {
  return (
    <section aria-labelledby="scale-heading" className="container-page pb-28">
      <Reveal className="text-center">
        <h2 id="scale-heading" className="text-[34px] leading-10 tracking-[-0.02em] sm:text-h2 sm:leading-[50px]">Alerts when they matter.<br /><span className="text-muted">Quiet when they don&apos;t.</span></h2>
        <p className="mt-4 text-lg text-muted">Decide how early you want a heads-up. Your receipts stay with you.</p>
      </Reveal>
      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        <Reveal><AlertTimingCard /></Reveal>
        <Reveal delay={0.1}><PrivacyCard /></Reveal>
      </div>
    </section>
  );
}
