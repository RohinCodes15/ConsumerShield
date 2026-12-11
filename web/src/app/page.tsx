import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Scanner } from "@/components/Scanner";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

const STEPS = [
  { title: "Scan a receipt", text: "Take a photo. The store, date and items are read on your phone, and card details are thrown away." },
  { title: "We check every item", text: "Each item is looked up in the official U.S. recall lists: CPSC for household products, FDA for food." },
  { title: "We keep watching", text: "Saved receipts are checked again for new recalls. If one matches, you get clear steps and a message for the store." },
];

const PRIVACY: { icon: IconName; title: string; text: string }[] = [
  { icon: "scan", title: "Read on your device", text: "Your photo is never uploaded. The text is read in your browser." },
  { icon: "shield-check", title: "Card numbers ignored", text: "Card, payment and approval lines are removed before anything is shown or saved." },
  { icon: "check", title: "No account", text: "Your receipts are saved in this browser only. Remove them any time." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section aria-labelledby="hero-heading" className="container-page pt-14 sm:pt-20">
          <h1 id="hero-heading" className="max-w-3xl animate-rise text-[40px] leading-[44px] tracking-[-0.03em] sm:text-display sm:leading-[68px]">
            Is anything you bought recalled?
          </h1>
          <p className="mt-5 max-w-2xl animate-rise text-lg text-muted [animation-delay:80ms] sm:text-xl">
            Most recalled products are never returned, because the people who own them never hear about it. Scan a receipt and ConsumerShield checks every item against official recall lists, then keeps watching.
          </p>
          <div id="scan" className="mt-10 scroll-mt-24 animate-rise [animation-delay:160ms]">
            <Scanner />
          </div>
        </section>

        <section aria-labelledby="why-heading" className="container-page pt-24">
          <h2 id="why-heading" className="text-h2-md">Why this matters</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <figure className="rounded-xl bg-canvas p-6">
              <p className="text-display leading-none tracking-[-0.03em] text-shield">33%</p>
              <figcaption className="mt-3 text-muted">On average, only a third of recalled products sold to consumers were returned or repaired, in recalls studied by the CPSC.</figcaption>
            </figure>
            <figure className="rounded-xl bg-canvas p-6">
              <p className="text-display leading-none tracking-[-0.03em] text-shield">6%</p>
              <figcaption className="mt-3 text-muted">The consumer response rate when a recall is announced only by press release. Most people simply never see it.</figcaption>
            </figure>
          </div>
          <p className="mt-4 text-xs text-muted">
            Sources: CPSC,{" "}
            <a className="underline underline-offset-2" href="https://www.cpsc.gov/s3fs-public/February_2016_Report_to_Congress_Pursuant_to_Section_104d_Recall_Notification_Effectiveness-FINAL.pdf" target="_blank" rel="noopener noreferrer">Report to Congress on Recall Notification Effectiveness</a>{" "}(2016) and{" "}
            <a className="underline underline-offset-2" href="https://www.cpsc.gov/s3fs-public/Recall_Effectiveness_Workshop_Report-2018.pdf" target="_blank" rel="noopener noreferrer">Recall Effectiveness Workshop Report</a>{" "}(2018).
          </p>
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

        <section aria-labelledby="privacy-heading" className="container-page pt-24">
          <h2 id="privacy-heading" className="text-h2-md">Private by design</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {PRIVACY.map((w) => (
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
              <h2 id="cta-heading" className="text-h2-md">Check your last few receipts.</h2>
              <p className="mt-2 max-w-lg text-white/70">It takes under a minute, and it could keep someone in your home safe.</p>
            </div>
            <Button href="/#scan" variant="light" size="lg">Scan a receipt</Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
