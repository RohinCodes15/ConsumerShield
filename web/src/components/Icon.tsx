export type IconName =
  | "shield-check" | "scan" | "clock" | "alert" | "tag" | "check" | "upload" | "copy" | "trash"
  | "home" | "receipt" | "cart" | "chart" | "file" | "download" | "calendar" | "search" | "fuel" | "edit";

// Original 16px stroke glyphs. One path per icon keeps this table small.
const PATHS: Record<IconName, string> = {
  "shield-check": "M8 1.8l5 2v4.2c0 3-2.1 5-5 6.2-2.9-1.2-5-3.2-5-6.2V3.8zM5.8 8l1.7 1.7 2.7-3",
  scan: "M2 5V3a1 1 0 011-1h2M11 2h2a1 1 0 011 1v2M14 11v2a1 1 0 01-1 1h-2M5 14H3a1 1 0 01-1-1v-2M2.5 8h11",
  clock: "M8 2a6 6 0 100 12A6 6 0 008 2zM8 5v3.2l2 1.3",
  alert: "M8 2.2l6 10.6H2zM8 6.5v3M8 11.3h.01",
  tag: "M2.5 8.5V3a.5.5 0 01.5-.5h5.5l5 5-5.5 5.5zM5.5 5.5h.01",
  check: "M3 8.5l3.2 3.2L13 5",
  upload: "M8 11V3M5 6l3-3 3 3M3 13h10",
  copy: "M5.5 5.5h7v8h-7zM3.5 10.5v-8h7",
  home: "M2.5 7.5L8 3l5.5 4.5V13a.5.5 0 01-.5.5H3a.5.5 0 01-.5-.5zM6.5 13.5V10h3v3.5",
  receipt: "M4 2h8v12l-2-1.2L8 14l-2-1.2L4 14zM6 5.5h4M6 8h4M6 10.5h2",
  cart: "M1.5 2.5h2l1.6 7.5h7l1.4-5.5H4.3M6 13h.01M11.5 13h.01",
  chart: "M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5",
  file: "M4 1.5h5l3 3v10H4zM9 1.5v3h3M6 8.5h4M6 11h4",
  download: "M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10",
  calendar: "M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3",
  search: "M7 2.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM10.5 10.5l3 3",
  fuel: "M3 13.5V3a1 1 0 011-1h5a1 1 0 011 1v10.5M2 13.5h9M5 5h3M10 6l2 1.5V11a1 1 0 002 0V5.5L12 3.5",
  edit: "M10.5 2.5l3 3-8 8H2.5v-3zM9 4l3 3",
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
