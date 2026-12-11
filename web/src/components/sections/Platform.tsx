import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ArrowUpRight } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { Wordmark } from "@/components/ui/Wordmark";

interface CardProps { strong: string; soft: string; href: string; tall?: boolean; children: ReactNode }

function BentoCard({ strong, soft, href, tall, children }: CardProps) {
  return (
    <article className={`group relative overflow-hidden rounded-xl border border-line bg-canvas ${tall ? "h-[560px]" : "h-[500px]"}`}>
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(circle_at_80%_10%,#000,transparent_60%)]" aria-hidden="true" />
      <header className="relative flex items-start justify-between gap-4 p-6 sm:p-8">
        <h3 className="max-w-[17ch] text-[22px] leading-7 sm:text-card sm:leading-7">
          {strong} <span className="text-muted">{soft}</span>
        </h3>
        <Link href={href} aria-label={`Go to: ${strong}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-white transition-colors duration-300 ease-ramp group-hover:bg-shield-soft">
          <ArrowUpRight />
        </Link>
      </header>
      <div className="absolute inset-x-6 bottom-0 top-[130px] [mask-image:linear-gradient(#000_90%,transparent)] transition-transform duration-500 ease-out-expo group-hover:-translate-y-2 sm:inset-x-8">
        {children}
      </div>
    </article>
  );
}

function ChatAndCard() {
  return (
    <div className="relative h-full">
      <p className="w-[300px] max-w-full rounded-xl rounded-bl-sm bg-white p-4 text-sm leading-[21px] shadow-sm">
        Warmly Space Heater, $64.99 at DemoMart.<br />Return window closes in 6 days.<br />Added to your dashboard (sample).
      </p>
      <div className="absolute inset-x-0 top-[150px] h-[300px] overflow-hidden rounded-t-xl border border-line bg-white p-5">
        <Wordmark className="text-[18px]" />
        <div className="mt-6 rounded-lg bg-danger-soft p-4">
          <p className="flex items-center gap-2 text-sm text-danger">Act soon</p>
          <p className="mt-1 text-base">Return window closes in 6 days</p>
          <p className="mt-1 text-sm text-muted">Warmly Space Heater from DemoMart</p>
        </div>
        <p className="mt-4 w-fit rounded-md bg-shield px-3 py-2 text-xs text-white">Start a return</p>
      </div>
    </div>
  );
}

function AppWindow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="h-full overflow-hidden rounded-t-xl border border-line bg-white/70">
      <div className="flex items-center gap-1.5 border-b border-line px-3 py-2.5">
        {[0, 1, 2].map((i) => <i key={i} className="size-2.5 rounded-full bg-line-strong" />)}
        <span className="mx-auto text-[11px] text-muted">{title}</span>
      </div>
      {children}
    </div>
  );
}

const WINDOWS: [string, string, string][] = [["Warmly Space Heater", "6 days left", "Act soon"], ["Cascade Kettle", "21 days left", "Coming up"], ["Ridge Trail Shoes", "10 days left", "Coming up"], ["Orbit Robot Vacuum", "Closed", "Done"]];

function ReturnsWindow() {
  return (
    <AppWindow title="ConsumerShield demo">
      <div className="grid h-full grid-cols-[48px_1fr]">
        <div className="space-y-3 border-r border-line p-3">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="block size-5 rounded bg-line" />)}</div>
        <div className="space-y-3 p-4 text-xs">
          <div className="flex h-24 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line-strong text-muted">
            <span className="block size-6 rounded-full border border-line-strong" />Drop your receipt
          </div>
          {WINDOWS.map(([n, d, st]) => (
            <div key={n} className="flex items-center justify-between gap-2 rounded-md border border-line bg-white px-3 py-2.5">
              <span className="truncate">{n}</span><span className="tabular shrink-0 text-muted">{d}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 ${st === "Act soon" ? "bg-danger-soft text-danger" : st === "Coming up" ? "bg-warn-soft text-warn" : "bg-canvas text-muted"}`}>{st}</span>
            </div>
          ))}
        </div>
      </div>
    </AppWindow>
  );
}

const ROWS = [["Orbit Robot Vacuum", "DemoMart", "Ended Dec 5"], ["Linen Throw Blanket", "Hearth & Co.", "None"], ["Everyday Backpack", "Summit Supply", "Ends Dec 2028"], ["Trailhead Tent", "Summit Supply", "Ends Dec 2028"], ["Cascade Kettle", "Hearth & Co.", "Ends Dec 2027"]];

function WarrantyWindow() {
  return (
    <AppWindow title="Warranties">
      <ul className="divide-y divide-line text-xs">
        {ROWS.map(([m, c, code]) => (
          <li key={m} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-3">
            <span><span className="block text-ink">{m}</span><span className="text-muted">{c}</span></span>
            <span className={`rounded-full px-2 py-0.5 ${code === "None" || code.startsWith("Ended") ? "bg-canvas text-muted" : "bg-shield-soft text-shield"}`}>{code}</span>
          </li>
        ))}
      </ul>
    </AppWindow>
  );
}

function PriceWindow() {
  return (
    <AppWindow title="Price drops">
      <div className="p-5">
        <p className="text-[22px] leading-7 tracking-[-0.02em]">Trailhead 4-Person Tent</p>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">You paid <span className="rounded bg-canvas px-1.5 py-0.5">Sample data</span></p>
        <p className="tabular text-xl">$219.00 <span className="text-sm text-muted">listed at $179.00 today</span></p>
        <svg viewBox="0 0 300 90" className="mt-3 w-full" role="img" aria-label="Sample price trending down">
          <defs><linearGradient id="price" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6f6b67" stopOpacity=".2" /><stop offset="1" stopColor="#2f4bff" stopOpacity="0" /></linearGradient></defs>
          <path d="M0 14 C60 16 110 22 160 40 S250 64 300 72 V90 H0Z" fill="url(#price)" />
          <path d="M0 14 C60 16 110 22 160 40 S250 64 300 72" fill="none" stroke="#6f6b67" strokeWidth="1.6" />
        </svg>
        <p className="mt-2 text-xs text-muted">Some stores adjust prices. Many don&apos;t, so ask and check their policy.</p>
      </div>
    </AppWindow>
  );
}

function MessagePreview() {
  return (
    <div className="space-y-3 px-1 pt-2">
      <div className="rounded-xl bg-white p-4 text-[13px] leading-5 shadow-sm">
        <p>Hello,</p>
        <p className="mt-2">I&apos;d like to return the Warmly Space Heater for a refund.</p>
        <p className="mt-2 text-muted">Purchase date, store and price are filled in for you.</p>
      </div>
      <p className="flex w-fit items-center gap-2 rounded-full bg-shield px-4 py-2 text-xs text-white">Copy message</p>
      <ul className="space-y-1.5 text-xs text-muted"><li>Have your receipt or order number</li><li>Bring the item and its packaging</li></ul>
    </div>
  );
}

// Cards sit in a swipeable row on small screens and in a grid from lg up.
const ROW = "flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:gap-6 lg:overflow-visible lg:pb-0";
const SLIDE = "w-[86%] shrink-0 snap-start sm:w-[60%] lg:w-auto";

export function Platform() {
  return (
    <section id="platform" aria-labelledby="platform-heading" className="container-page scroll-mt-20 pb-28">
      <Reveal>
        <h2 id="platform-heading" className="text-[32px] leading-9 tracking-[-0.015em] sm:text-h2-md sm:leading-[42px]">
          Everything you bought, in one place.<br /><span className="text-muted">Every deadline, counted for you.</span>
        </h2>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/#scan" variant="primary" size="md">Scan a sample receipt</Button>
          <Button href="/app" variant="soft" size="md">Open the dashboard</Button>
        </div>
      </Reveal>
      <div className={`${ROW} mt-12 lg:grid-cols-2`}>
        <Reveal className={SLIDE}><BentoCard tall href="/#scan" strong="Receipts" soft="that read themselves"><ChatAndCard /></BentoCard></Reveal>
        <Reveal delay={0.08} className={SLIDE}><BentoCard tall href="/app" strong="Return windows" soft="counted down for you"><ReturnsWindow /></BentoCard></Reveal>
      </div>
      <div className={`${ROW} mt-6 lg:grid-cols-2 xl:grid-cols-3`}>
        <Reveal className={SLIDE}><BentoCard href="/#watch" strong="Warranties" soft="remembered, not lost in a drawer"><WarrantyWindow /></BentoCard></Reveal>
        <Reveal delay={0.08} className={SLIDE}><BentoCard href="/#watch" strong="Price drops" soft="worth asking about"><PriceWindow /></BentoCard></Reveal>
        <Reveal delay={0.16} className={SLIDE}><BentoCard href="/#claims" strong="Claim help" soft="in plain words"><MessagePreview /></BentoCard></Reveal>
      </div>
    </section>
  );
}
