import type { IconName } from "@/lib/content";

// Original 16px stroke glyphs. One path per icon keeps this table small.
const PATHS: Record<IconName, string> = {
  card: "M2 5h12v7H2zM2 7.5h12",
  receipt: "M4 2h8v12l-2-1.2L8 14l-2-1.2L4 14zM6 5.5h4M6 8h4",
  plane: "M2 9l12-5-4 9-2-3.5zM8 9.5L14 4",
  bill: "M3 2.5h10v11H3zM5.5 6h5M5.5 8.5h5M5.5 11h3",
  cart: "M2 3h2l1.5 7h6.5l1.5-5H5M6.5 13h.01M11 13h.01",
  box: "M2.5 5L8 2.5 13.5 5v6L8 13.5 2.5 11zM2.5 5L8 7.5 13.5 5M8 7.5v6",
  bank: "M2 6l6-3.5L14 6zM3.5 7v5M6.5 7v5M9.5 7v5M12.5 7v5M2 13.5h12",
  chart: "M2.5 13.5h11M4 11l3-3.5 2 2 3.5-5",
  invoice: "M4 2h6l3 3v9H4zM10 2v3h3M6 9h5M6 11.5h3",
  layers: "M8 2.5l6 3-6 3-6-3zM2 8.5l6 3 6-3M2 11.5l6 3 6-3",
  book: "M3 3h7a2 2 0 012 2v8.5H5a2 2 0 01-2-2zM3 11.5A2 2 0 015 9.5h7",
  globe: "M8 2a6 6 0 100 12A6 6 0 008 2zM2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12",
  code: "M5.5 5L2.5 8l3 3M10.5 5l3 3-3 3M9 3.5l-2 9",
  link: "M7 9a2.5 2.5 0 003.5 0l2-2A2.5 2.5 0 009 3.5l-.7.7M9 7a2.5 2.5 0 00-3.5 0l-2 2A2.5 2.5 0 007 12.5l.7-.7",
  spark: "M8 2v4M8 10v4M2 8h4M10 8h4M4 4l2 2M10 10l2 2M12 4l-2 2M6 10l-2 2",
  gauge: "M2.5 11a5.5 5.5 0 1111 0M8 11l2.5-3.5M5 11h.01M11 11h.01",
  shield: "M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4zM5.8 8l1.7 1.7L10.5 6.5",
  users: "M6 7.5a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM2 13c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5M11 7a1.8 1.8 0 100-3.6M12 9.8c1.2.4 2 1.4 2 3.2",
  news: "M3 3h8v10H4a1 1 0 01-1-1zM11 6h2v6a1 1 0 01-2 0M5 6h4M5 8.5h4M5 11h2",
  doc: "M4 2h5l3 3v9H4zM9 2v3h3M6 8h4M6 10.5h4",
  handshake: "M2 8l3-3 3 1 3-1 3 3-4.5 4.5a1.4 1.4 0 01-2 0L5 10",
  star: "M8 2l1.9 4 4.1.5-3 3 .8 4.2L8 11.6 4.2 13.7 5 9.5l-3-3L6.1 6z",
};

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Chevron({ open = false }: { open?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      className={`transition-transform duration-200 ease-ramp ${open ? "rotate-180" : ""}`}>
      <path d="M2.5 4.5L6 8l3.5-3.5" />
    </svg>
  );
}

export function ArrowUpRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10l6-6M4.5 4H10v5.5" />
    </svg>
  );
}
