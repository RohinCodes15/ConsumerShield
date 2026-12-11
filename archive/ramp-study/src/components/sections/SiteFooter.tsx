import { FOOTER_COLUMNS } from "@/lib/content";
import { EmailForm } from "@/components/ui/EmailForm";

export function SiteFooter() {
  return (
    <footer id="site-footer" className="-mt-10 bg-footer pb-24 pt-28 text-white">
      <div className="container-page">
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="mb-4 text-sm">{col.title}</h3>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l}><a href="#" className="text-sm text-white/60 transition-colors duration-200 hover:text-white">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-20 grid gap-10 border-t border-white/10 pt-10 lg:grid-cols-2">
          <div className="space-y-3 text-sm leading-6 text-white/60">
            <p>© 2026 Meridian Placeholder Inc. “Meridian” is a fictional brand.</p>
            <p>This page is a design reconstruction study. All copy, marks and imagery are original placeholders. It is not a financial service, and no product shown here exists.</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {["Terms of service", "Privacy policy", "Editorial guidelines"].map((t) => <li key={t}><a href="#" className="underline underline-offset-2 hover:text-white">{t}</a></li>)}
            </ul>
          </div>
          <div>
            <p className="mb-4 text-sm text-white/60">Join <span className="text-white">85,000+ placeholder businesses</span> simplifying their finances.</p>
            <EmailForm tone="dark" />
          </div>
        </div>
      </div>
    </footer>
  );
}
