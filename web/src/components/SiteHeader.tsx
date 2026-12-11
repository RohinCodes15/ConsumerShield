import Link from "next/link";
import { Button } from "./Button";
import { Wordmark } from "./Wordmark";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" aria-label="ConsumerShield home"><Wordmark /></Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/#how" className="hidden rounded-md px-3 py-2 text-[15px] hover:bg-canvas sm:block">How it works</Link>
          <Link href="/app" className="rounded-md px-2 py-2 text-[15px] hover:bg-canvas sm:px-3">Dashboard</Link>
          <Button href="/#scan" variant="primary" size="sm"><span className="sm:hidden">Scan</span><span className="hidden sm:inline">Scan a receipt</span></Button>
        </nav>
      </div>
    </header>
  );
}
