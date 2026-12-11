"use client";

import { useState } from "react";
import { NAV } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { Chevron } from "@/components/ui/Icon";

/** Full-height drawer shown below the header on small screens. */
export function MobileMenu({ onNavigate }: { onNavigate: () => void }) {
  const [openLabel, setOpenLabel] = useState<string | null>(null);

  return (
    <div id="mobile-menu" role="dialog" aria-label="Site menu"
      className="fixed inset-x-0 top-[62px] bottom-0 z-40 flex flex-col overflow-y-auto bg-white px-4 pb-6 lg:hidden">
      <ul className="border-t border-line">
        {NAV.map((menu) => {
          const open = openLabel === menu.label;
          return (
            <li key={menu.label} className="border-b border-line">
              <button type="button" aria-expanded={open} aria-controls={`m-${menu.label}`}
                onClick={() => setOpenLabel(open ? null : menu.label)}
                className="flex h-16 w-full items-center justify-between text-left text-lg">
                {menu.label}
                <Chevron open={open} />
              </button>
              {open && (
                <ul id={`m-${menu.label}`} className="pb-3">
                  {menu.groups.flatMap((g) => g.items).map((item) => (
                    <li key={item.name}>
                      <a href="#" onClick={onNavigate} className="block py-2.5 text-base text-ink">
                        {item.name}
                        <span className="block text-sm text-muted">{item.blurb}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        <li className="border-b border-line">
          <a href="#pricing" onClick={onNavigate} className="flex h-16 items-center text-lg">Pricing</a>
        </li>
      </ul>
      <div className="mt-auto grid grid-cols-2 gap-3 pt-8">
        <Button href="#" variant="dark" size="lg">Sign in</Button>
        <Button href="#" variant="lime" size="lg">See a demo</Button>
        <Button href="#" variant="dark" size="lg" className="col-span-2">Get started</Button>
      </div>
    </div>
  );
}
