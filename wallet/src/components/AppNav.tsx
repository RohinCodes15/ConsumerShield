"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/app", label: "Overview", icon: "home" },
  { href: "/app/receipts", label: "Receipts", icon: "receipt" },
  { href: "/app/plan", label: "Plan", icon: "cart" },
  { href: "/app/spending", label: "Spending", icon: "chart" },
  { href: "/app/taxes", label: "Taxes & claims", icon: "file" },
];

/** Tabs across the top of My receipts. Scrolls sideways on small phones instead of wrapping. */
export function AppNav() {
  const path = usePathname();
  return (
    <nav aria-label="My receipts" className="border-b border-line bg-white">
      <ul className="container-page flex max-w-4xl gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const active = path === t.href || (t.href !== "/app" && path.startsWith(t.href));
          return (
            <li key={t.href} className="shrink-0">
              <Link href={t.href} aria-current={active ? "page" : undefined}
                className={`flex h-12 items-center gap-2 border-b-2 px-2.5 text-sm sm:px-3 ${active ? "border-shield text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                <span className="hidden sm:inline"><Icon name={t.icon} /></span> {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
