import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { ScanDemo } from "@/components/ScanDemo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

const STEPS = [
  { title: "Scan your receipt", text: "Snap a photo after you buy something. The store, price and date are read for you." },
  { title: "We count the deadlines", text: "Return windows and warranties are tracked, and the most urgent one comes first." },
  { title: "Send a ready-made message", text: "Get a short, polite message for the store. Copy it, send it, done." },
];

const WATCHES: { icon: IconName; title: string; text: string }[] = [
  { icon: "clock", title: "Return windows", text: "A heads-up before the last day to return something." },
  { icon: "shield-check", title: "Warranties", text: "A reminder before a warranty runs out, not after." },
  { icon: "alert", title: "Recalls", text: "A flag if something you own matches a safety notice." },
  { icon: "tag", title: "Price drops", text: "A nudge to ask for the difference when the price falls." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section aria-labelledby="hero-heading" className="container-page pt-14 sm:pt-20">
          <h1 id="hero-heading" className="max-w-3xl animate-rise text-[40px] leading-[44px] tracking-[-0.03em] sm:text-display sm:leading-[68px]">
            Never miss a return, warranty or refund again.
          </h1>
          <p className="mt-5 max-w-xl animate-rise text-lg text-muted [animation-delay:80ms] sm:text-xl">
            Scan a receipt. ConsumerShield remembers the deadlines and tells you what to ask the store for.
          </p>
          <div id="scan" className="mt-10 scroll-mt-24 animate-rise [animation-delay:160ms]">
            <ScanDemo />
          </div>
        </section>

        <section id="how" aria-labelledby="how-heading" className="container-page scroll-mt-20 pt-24">
          <h2 id="how-heading" className="text-h2-md">How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-line p-6">
                <span className="flex size-8 items-center justify-center rounded-full bg-shield-soft text-sm text-shield">{i + 1}</span>
                <h3 className="mt-4 text-card">{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="watch-heading" className="container-page pt-24">
          <h2 id="watch-heading" className="text-h2-md">What it watches for you</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WATCHES.map((w) => (
              <li key={w.title} className="rounded-xl bg-canvas p-6">
                <span className="text-shield"><Icon name={w.icon} size={22} /></span>
                <h3 className="mt-4 text-lg">{w.title}</h3>
                <p className="mt-1 text-sm text-muted">{w.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="cta-heading" className="container-page pt-24">
          <div className="flex flex-col items-start gap-6 rounded-2xl bg-ink p-8 text-white sm:p-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="cta-heading" className="text-h2-md">See it with sample data.</h2>
              <p className="mt-2 max-w-lg text-white/70">The dashboard comes loaded with six made-up purchases, so you can try every alert right away.</p>
            </div>
            <Button href="/app" variant="light" size="lg">Open the dashboard</Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
