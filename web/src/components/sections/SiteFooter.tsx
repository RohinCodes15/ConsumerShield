import Link from "next/link";
import { FOOTER_COLUMNS } from "@/lib/content";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteFooter() {
  return (
    <footer id="site-footer" className="-mt-10 bg-footer pb-16 pt-28 text-white">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Wordmark className="text-white" />
            <p className="mt-4 max-w-xs text-sm leading-6 text-white/60">Know every deadline on everything you buy.</p>
          </div>
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="mb-4 text-sm">{col.title}</h3>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}><Link href={l.href} className="text-sm text-white/60 transition-colors duration-200 hover:text-white">{l.label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div id="about-demo" className="mt-20 scroll-mt-24 space-y-3 border-t border-white/10 pt-10 text-sm leading-6 text-white/60">
          <p>ConsumerShield is a hackathon prototype for the Creators AI Winter Challenge.</p>
          <p className="max-w-3xl">Every receipt, purchase, store term and recall notice you see is synthetic demo data stored only in your browser. Recall matches are made-up notices, not real recalls. No refund, replacement or saving is ever guaranteed, and nothing here is legal or financial advice.</p>
        </div>
      </div>
    </footer>
  );
}
