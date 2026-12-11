import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ArrowUpRight } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { Wordmark } from "@/components/ui/Wordmark";

interface CardProps { strong: string; soft: string; tall?: boolean; children: ReactNode }

function BentoCard({ strong, soft, tall, children }: CardProps) {
  return (
    <article className={`group relative overflow-hidden rounded-xl border border-line bg-canvas ${tall ? "h-[560px]" : "h-[500px]"}`}>
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(circle_at_80%_10%,#000,transparent_60%)]" aria-hidden="true" />
      <header className="relative flex items-start justify-between gap-4 p-6 sm:p-8">
        <h3 className="max-w-[17ch] text-[22px] leading-7 sm:text-card sm:leading-7">
          {strong} <span className="text-muted">{soft}</span>
        </h3>
        <a href="#" aria-label={`Learn more: ${strong}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-white transition-colors duration-300 ease-ramp group-hover:bg-lime">
          <ArrowUpRight />
        </a>
      </header>
      <div className="absolute inset-x-6 bottom-0 top-[130px] [mask-image:linear-gradient(#000_72%,transparent)] transition-transform duration-500 ease-out-expo group-hover:-translate-y-2 sm:inset-x-8">
        {children}
      </div>
    </article>
  );
}

function ChatAndCard() {
  return (
    <div className="relative h-full">
      <p className="w-[300px] max-w-full rounded-xl rounded-bl-sm bg-white p-4 text-sm leading-[21px] shadow-sm">
        $44.76 at Target, spent from “Trip to New York”.<br />Receipt matched — no action from you.<br />Memo set to “Office supplies”.
      </p>
      <div className="absolute inset-x-0 top-[150px] h-[300px] overflow-hidden rounded-t-xl bg-[#1d1d1d] p-6 text-white"
        style={{ backgroundImage: "repeating-radial-gradient(circle at 85% 120%, rgb(255 255 255 / 0.09) 0 1px, transparent 1px 7px)" }}>
        <Wordmark className="text-[34px]" />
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

function ApprovalWindow() {
  return (
    <AppWindow title="Meridian.Admin">
      <div className="grid h-full grid-cols-[48px_1fr]">
        <div className="space-y-3 border-r border-line p-3">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="block size-5 rounded bg-line" />)}</div>
        <div className="space-y-3 p-4 text-xs">
          <div className="flex h-24 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line-strong text-muted">
            <span className="block size-6 rounded-full border border-line-strong" />Drop your invoice
          </div>
          {[["Studio licence", "$11,250", "Needs approval"], ["Cloud hosting", "$3,480", "Approved"], ["Office lease", "$9,200", "Needs approval"], ["Legal retainer", "$4,100", "Approved"]].map(([n, a, st]) => (
            <div key={n} className="flex items-center justify-between rounded-md border border-line bg-white px-3 py-2.5">
              <span>{n}</span><span className="tabular text-muted">{a}</span>
              <span className={`rounded-full px-2 py-0.5 ${st === "Approved" ? "bg-lime/50" : "bg-canvas text-muted"}`}>{st}</span>
            </div>
          ))}
        </div>
      </div>
    </AppWindow>
  );
}

const ROWS = [["Northwind Office", "Office", "—"], ["Skyline Air", "Travel", "6700 · Travel"], ["Harbor Hotels", "Lodging", "6680 · Lodging"], ["Orchard Devices", "Equipment", "—"], ["Kestrel Jets", "Travel", "6700 · Travel"]];

function LedgerWindow() {
  return (
    <AppWindow title="Transactions">
      <ul className="divide-y divide-line text-xs">
        {ROWS.map(([m, c, code]) => (
          <li key={m} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-3">
            <span><span className="block text-ink">{m}</span><span className="text-muted">{c}</span></span>
            <span className={`rounded-full px-2 py-0.5 ${code === "—" ? "bg-canvas text-muted" : "bg-lime/50 text-ink"}`}>{code}</span>
          </li>
        ))}
      </ul>
    </AppWindow>
  );
}

function TreasuryWindow() {
  return (
    <AppWindow title="Treasury">
      <div className="p-5">
        <p className="text-[28px] leading-8 tracking-[-0.02em]">Cash &amp; Treasury</p>
        <p className="mt-3 text-xs text-muted">Total balance</p>
        <p className="tabular text-xl">$658,356.89</p>
        <svg viewBox="0 0 300 90" className="mt-3 w-full" role="img" aria-label="Balance trending upward">
          <defs><linearGradient id="treasury" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c9b8ff" stopOpacity=".7" /><stop offset="1" stopColor="#c9b8ff" stopOpacity="0" /></linearGradient></defs>
          <path d="M0 70 C60 66 110 60 160 52 S250 22 300 14 V90 H0Z" fill="url(#treasury)" />
          <path d="M0 70 C60 66 110 60 160 52 S250 22 300 14" fill="none" stroke="#7a62d6" strokeWidth="1.6" />
        </svg>
      </div>
    </AppWindow>
  );
}

const TILE_COLORS = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#0c0a08", "#ec4899", "#14b8a6"];

function IntegrationGrid() {
  const tiles = Array.from({ length: 20 }, (_, i) => i);
  return (
    <ul className="grid grid-cols-5 gap-3 px-1 pt-2 [mask-image:linear-gradient(#000_55%,transparent)]" aria-label="Integrations">
      {tiles.map((i) => (
        <li key={i} className={`flex aspect-square items-center justify-center rounded-2xl bg-white shadow-sm ${i % 2 ? "translate-y-5" : ""}`}>
          <span aria-hidden="true" className={`size-5 ${i % 3 === 0 ? "rounded-full" : i % 3 === 1 ? "rounded-md" : "rotate-45 rounded-[4px]"}`}
            style={{ background: TILE_COLORS[(i * 3) % TILE_COLORS.length] }} />
        </li>
      ))}
    </ul>
  );
}

export function Platform() {
  return (
    <section id="platform" aria-labelledby="platform-heading" className="container-page pb-28">
      <Reveal>
        <h2 id="platform-heading" className="text-[32px] leading-9 tracking-[-0.015em] sm:text-h2-md sm:leading-[42px]">
          One platform for all of finance.<br /><span className="text-muted">Agents for every workflow, around the clock.</span>
        </h2>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="#" variant="lime" size="md">Switch in days, not months</Button>
          <Button href="#" variant="soft" size="md">View demo</Button>
        </div>
      </Reveal>
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <Reveal><BentoCard tall strong="Cards & expenses" soft="that handle themselves"><ChatAndCard /></BentoCard></Reveal>
        <Reveal delay={0.08}><BentoCard tall strong="Purchasing" soft="without chasing approvals"><ApprovalWindow /></BentoCard></Reveal>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Reveal><BentoCard strong="Close automation" soft="ends month-end madness"><LedgerWindow /></BentoCard></Reveal>
        <Reveal delay={0.08}><BentoCard strong="Banking" soft="that moves money to the best return"><TreasuryWindow /></BentoCard></Reveal>
        <Reveal delay={0.16}><BentoCard strong="200+ integrations" soft="to the tools you already use"><IntegrationGrid /></BentoCard></Reveal>
      </div>
    </section>
  );
}
