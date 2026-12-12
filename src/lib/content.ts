// Navigation and footer links. All copy is original.
import type { IconName } from "@/components/ui/Icon";

export type MenuItem = { name: string; blurb: string; icon: IconName; href: string };
export type MenuGroup = { label: string; items: readonly MenuItem[] };
export type NavMenu = {
  label: string;
  groups: readonly MenuGroup[];
  featured?: { eyebrow: string; title: string; blurb: string };
};

export const NAV: readonly NavMenu[] = [
  {
    label: "Product",
    featured: {
      eyebrow: "Try it",
      title: "Scan a sample receipt",
      blurb: "See dates, recall checks and claim help appear in seconds.",
    },
    groups: [
      { label: "Scan", items: [
        { name: "Receipt scanning", blurb: "Store, item, price and date", icon: "scan", href: "/#scan" },
        { name: "Purchase dashboard", blurb: "Everything you bought, ranked", icon: "receipt", href: "/app" },
      ] },
      { label: "Protect", items: [
        { name: "Return windows", blurb: "Counted down for you", icon: "clock", href: "/#how" },
        { name: "Warranties", blurb: "End dates, with their source", icon: "shield-check", href: "/#how" },
        { name: "Recall check", blurb: "Official CPSC and FDA notices", icon: "alert", href: "/#how" },
      ] },
      { label: "Act", items: [
        { name: "Claim help", blurb: "A plain message, ready to send", icon: "copy", href: "/app" },
      ] },
    ],
  },
  {
    label: "Learn",
    groups: [
      { label: "About", items: [
        { name: "What it tracks", blurb: "Receipts, products, warranties and more", icon: "receipt", href: "/#coverage" },
        { name: "How it works", blurb: "From receipt to request", icon: "scan", href: "/#how" },
        { name: "Sources and limits", blurb: "What is real and what is not", icon: "alert", href: "/#limits" },
      ] },
    ],
  },
] as const;

export const FOOTER_COLUMNS = [
  { title: "Product", links: [
    { label: "Scan a receipt", href: "/#scan" }, { label: "Dashboard", href: "/app" },
  ] },
  { title: "Learn", links: [
    { label: "How it works", href: "/#how" }, { label: "Sources and limits", href: "/#limits" },
  ] },
] as const;
