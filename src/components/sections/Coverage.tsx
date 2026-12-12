import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";

// What one receipt turns into. One line each, so the whole picture fits on a screen.
const ASPECTS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: "receipt", title: "Receipts", text: "Store, date, items and prices, read from a photo or PDF. Card numbers are never kept." },
  { icon: "tag", title: "Products", text: "Every item is saved with its price, model and barcode when the receipt shows them." },
  { icon: "clock", title: "Return windows", text: "The last day to take each item back, counted down, with the policy it came from." },
  { icon: "shield-check", title: "Warranties", text: "When coverage ends, from the maker's terms when we have them on file." },
  { icon: "alert", title: "Recalls", text: "Each product is checked against official CPSC and FDA notices, and re-checked later." },
  { icon: "copy", title: "Claims", text: "The documents to bring and a ready message for a return, repair or refund." },
];

export function Coverage() {
  return (
    <section id="coverage" aria-labelledby="coverage-heading" className="container-page scroll-mt-20 pb-20">
      <h2 id="coverage-heading" className="text-[26px] leading-8 tracking-[-0.015em] sm:text-lead">What ConsumerShield keeps track of</h2>
      <ul className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {ASPECTS.map((a) => (
          <li key={a.title} className="bg-white p-5">
            <p className="flex items-center gap-2.5">
              <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-md bg-canvas text-ink"><Icon name={a.icon} /></span>
              <span className="text-base">{a.title}</span>
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">{a.text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm"><Link href="/app" className="underline underline-offset-4">See them for your purchases in the dashboard</Link></p>
    </section>
  );
}
