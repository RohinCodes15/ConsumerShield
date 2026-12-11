"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { NAV } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { Chevron } from "@/components/ui/Icon";
import { Wordmark } from "@/components/ui/Wordmark";
import { NavPanel } from "./NavPanel";
import { MobileMenu } from "./MobileMenu";

const HEADER_HEIGHT = 62;
const CLOSE_DELAY_MS = 140;

export function SiteHeader() {
  const reduce = useReducedMotion();
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overDark, setOverDark] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

  const cancelClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); };
  const scheduleClose = () => { cancelClose(); closeTimer.current = setTimeout(() => setOpenLabel(null), CLOSE_DELAY_MS); };
  const open = (label: string) => { cancelClose(); setOpenLabel(label); };

  // Header turns dark while it overlaps the footer.
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const margin = `0px 0px -${Math.max(window.innerHeight - HEADER_HEIGHT, 0)}px 0px`;
    const io = new IntersectionObserver(([entry]) => setOverDark(entry.isIntersecting), { rootMargin: margin });
    io.observe(footer);
    return () => io.disconnect();
  }, []);

  // Escape closes any open menu and returns focus to its trigger.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openLabel) triggers.current[openLabel]?.focus();
      setOpenLabel(null);
      setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openLabel]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  useEffect(() => cancelClose, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const activeMenu = NAV.find((m) => m.label === openLabel);
  const tone = overDark ? "bg-footer/95 text-white border-white/10" : "bg-white/95 text-ink border-line";
  const idle = overDark ? "text-white/80 hover:text-white" : "text-ink";

  return (
    <header className={`sticky top-0 z-50 border-b backdrop-blur transition-colors duration-300 ease-ramp ${tone}`}
      onMouseLeave={scheduleClose}>
      <div className="container-page relative flex h-[62px] items-center">
        <a href="#top" aria-label="Meridian home" className="mr-6"><Wordmark /></a>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((menu) => {
            const isOpen = openLabel === menu.label;
            return (
              <button key={menu.label} type="button" ref={(el) => { triggers.current[menu.label] = el; }}
                aria-expanded={isOpen} aria-controls={`panel-${menu.label}`}
                onMouseEnter={() => open(menu.label)} onFocus={() => cancelClose()}
                onClick={() => (isOpen ? setOpenLabel(null) : open(menu.label))}
                className={`flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[15px] transition-opacity duration-200 ${openLabel && !isOpen ? "opacity-60" : ""} ${idle}`}>
                {menu.label}<Chevron open={isOpen} />
              </button>
            );
          })}
          <a href="#pricing" onMouseEnter={() => setOpenLabel(null)} className={`flex h-[34px] items-center rounded-md px-3 text-[15px] ${idle}`}>Pricing</a>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <a href="#" className={`hidden h-[34px] items-center whitespace-nowrap rounded-md px-3 text-sm xl:flex ${overDark ? "border border-white/20" : "hover:bg-canvas"} ${idle}`}>Sign in</a>
            <Button href="#" variant="lime" size="sm">See a demo</Button>
            <Button href="#" variant="dark" size="sm">Get started</Button>
          </div>
          <button type="button" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen}
            aria-controls="mobile-menu" onClick={() => setMobileOpen((v) => !v)}
            className="flex size-10 items-center justify-center rounded-md bg-canvas text-ink lg:hidden">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              {mobileOpen ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M3 6h12M3 12h12" />}
            </svg>
          </button>
        </div>

        <AnimatePresence>
          {activeMenu && (
            <motion.div key={activeMenu.label} className="absolute inset-x-16 top-full z-10 hidden lg:block"
              onMouseEnter={cancelClose}
              initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}>
              <div className="text-ink"><NavPanel menu={activeMenu} id={`panel-${activeMenu.label}`} /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {activeMenu && <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 top-[62px] -z-10 hidden bg-ink/10 backdrop-blur-[1px] lg:block" />}
      {mobileOpen && <MobileMenu onNavigate={closeMobile} />}
    </header>
  );
}
