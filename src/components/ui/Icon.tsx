export type IconName =
  | "shield" | "shield-check" | "scan" | "receipt" | "clock" | "alert" | "tag"
  | "check" | "upload" | "copy" | "arrow-right" | "arrow-left" | "trash";

// Original 16px stroke glyphs. One path per icon keeps this table small.
const PATHS: Record<IconName, string> = {
  shield: "M8 1.8l5 2v4.2c0 3-2.1 5-5 6.2-2.9-1.2-5-3.2-5-6.2V3.8z",
  "shield-check": "M8 1.8l5 2v4.2c0 3-2.1 5-5 6.2-2.9-1.2-5-3.2-5-6.2V3.8zM5.8 8l1.7 1.7 2.7-3",
  scan: "M2 5V3a1 1 0 011-1h2M11 2h2a1 1 0 011 1v2M14 11v2a1 1 0 01-1 1h-2M5 14H3a1 1 0 01-1-1v-2M2.5 8h11",
  receipt: "M4 2h8v12l-2-1.2L8 14l-2-1.2L4 14zM6 5.5h4M6 8h4",
  clock: "M8 2a6 6 0 100 12A6 6 0 008 2zM8 5v3.2l2 1.3",
  alert: "M8 2.2l6 10.6H2zM8 6.5v3M8 11.3h.01",
  tag: "M2.5 8.5V3a.5.5 0 01.5-.5h5.5l5 5-5.5 5.5zM5.5 5.5h.01",
  check: "M3 8.5l3.2 3.2L13 5",
  upload: "M8 11V3M5 6l3-3 3 3M3 13h10",
  copy: "M5.5 5.5h7v8h-7zM3.5 10.5v-8h7",
  "arrow-right": "M3 8h10M9 4l4 4-4 4",
  "arrow-left": "M13 8H3M7 4L3 8l4 4",
  trash: "M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5",
};

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
      <path d="M4 10l6-6M5 4h5v5" />
    </svg>
  );
}
