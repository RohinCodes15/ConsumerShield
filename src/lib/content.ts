// All copy is original. Every number shown in the ticker is synthetic demo data.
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
      blurb: "See the dates and alerts appear in about ten seconds.",
    },
    groups: [
      { label: "Scan", items: [
        { name: "Receipt scanning", blurb: "Store, item, price and date", icon: "scan", href: "/#scan" },
        { name: "Purchase dashboard", blurb: "Everything you bought, ranked", icon: "receipt", href: "/app" },
      ] },
      { label: "Protect", items: [
        { name: "Return windows", blurb: "Counted down for you", icon: "clock", href: "/#watch" },
        { name: "Warranties", blurb: "End dates, remembered", icon: "shield-check", href: "/#watch" },
        { name: "Recall check", blurb: "Demo notices only", icon: "alert", href: "/#watch" },
        { name: "Price drops", blurb: "Worth asking about", icon: "tag", href: "/#watch" },
      ] },
      { label: "Act", items: [
        { name: "Claim help", blurb: "A plain message, ready to send", icon: "copy", href: "/#claims" },
      ] },
    ],
  },
  {
    label: "Learn",
    groups: [
      { label: "About", items: [
        { name: "How it works", blurb: "From receipt to request", icon: "scan", href: "/#platform" },
        { name: "About the demo data", blurb: "What is real and what is not", icon: "alert", href: "/#about-demo" },
      ] },
    ],
  },
] as const;

export const TICKER = [
  { label: "Receipts read", start: 4_210, step: [1, 4] },
  { label: "Return windows watched", start: 3_870, step: [1, 3] },
  { label: "Warranties tracked", start: 3_120, step: [0, 2] },
  { label: "Price drops spotted", start: 212, step: [0, 1] },
  { label: "Sample notices checked", start: 4_210, step: [1, 4] },
  { label: "Messages drafted", start: 640, step: [0, 1] },
] as const;

export const WATCH = [
  { icon: "receipt", name: "Receipts", note: "Store, item, price and date, read once." },
  { icon: "clock", name: "Return windows", note: "Counted down, flagged a week out." },
  { icon: "shield-check", name: "Warranties", note: "End dates, remembered." },
  { icon: "alert", name: "Recalls", note: "Demo notices matched by product name." },
  { icon: "tag", name: "Price drops", note: "Offered as a question, never a promise." },
  { icon: "copy", name: "Claims", note: "A plain message you edit and send." },
] as const satisfies readonly { icon: IconName; name: string; note: string }[];

export const RECOMMEND_CHIPS = [
  "A return window is closing",
  "Something might be recalled",
  "A price dropped",
  "A warranty is ending",
  "I can't find the receipt",
  "I don't know who to ask",
] as const;

export const RECOMMEND_RESULTS: Record<string, { title: string; blurb: string }> = {
  "A return window is closing": { title: "Return windows", blurb: "We count the days and flag it a week out, with a message ready." },
  "Something might be recalled": { title: "Recall check", blurb: "Demo notices are matched by product name. Real recalls need an official source." },
  "A price dropped": { title: "Price drops", blurb: "We suggest asking for an adjustment. Many stores don't offer one." },
  "A warranty is ending": { title: "Warranties", blurb: "We show the end date so you can ask about coverage in time." },
  "I can't find the receipt": { title: "Receipt scanning", blurb: "Keep every receipt in one place, readable at a glance." },
  "I don't know who to ask": { title: "Claim help", blurb: "A plain message and a short list of what to bring." },
};

export const FOOTER_COLUMNS = [
  { title: "Product", links: [
    { label: "Scan a receipt", href: "/#scan" }, { label: "Dashboard", href: "/app" }, { label: "Return windows", href: "/#watch" }, { label: "Claim help", href: "/#claims" },
  ] },
  { title: "Learn", links: [
    { label: "How it works", href: "/#platform" }, { label: "About the demo data", href: "/#about-demo" },
  ] },
] as const;
