# Design system

Tokens live in `web/src/app/globals.css` under `@theme`. Everything below is original to this project; the values were chosen by measuring the reference's public page (see `REFERENCE_AUDIT.md`), not by copying its assets.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#0c0a08` | Text, dark surfaces |
| `paper` | `#ffffff` | Page background |
| `canvas` | `#f4f2f0` | Cards, demo canvases, soft buttons |
| `line` / `line-strong` | `#e5e2df` / `#d2cecb` | Borders, dividers |
| `muted` | `#6f6b67` | Secondary text (4.5:1 on white) |
| `lime` / `lime-hover` | `#e4f222` / `#f5ff78` | Primary action |
| `night` / `night-hover` | `#1a1919` / `#202020` | Secondary action |
| `footer` | `#141414` | Footer |
| `sand` | `#eae2d9` | Testimonial media card |

One accent colour carries every primary action. Red (`#b91c1c`) is used only for errors, and only at AA contrast.

## Typography

Geist (via `next/font`) stands in for the reference's commercial typeface. Every size is weight 400; hierarchy comes from scale and the ink/muted split, with the second half of a headline set in `muted`.

| Role | Size / line | Tracking |
| --- | --- | --- |
| Display (h1) | 64 / 64 (44/46 on mobile) | -0.02em |
| Section title | 48 / 50 (34/40 on mobile) | -0.02em |
| Section title, medium | 40 / 42 | -0.015em |
| Lead | 28 / 32 | normal |
| Card title | 24 / 28 | normal |
| Body | 16 / 24 | normal |
| Eyebrow / ticker | 11–12, uppercase | 0.06em |

## Layout and spacing

- Page container: max 1440px, 64px side padding (32px below 1024, 16px below 640).
- Sections separate by 112px (`pb-28`); card grids use 24px gaps.
- Radii: buttons 6px, email pill 8px outer, cards 12px, closing section 40px at the bottom.
- Header: 62px, 1px bottom border, translucent white with backdrop blur.

## Components

`ui/Button`, `ui/EmailForm`, `ui/Reveal`, `ui/Icon`, `ui/Wordmark` are the shared primitives. `header/` holds the mega-menu and mobile drawer. `hero/` holds the hero, its demo loop and the live ticker. `sections/` holds one file per page section. Copy and menu data live in `lib/content.ts`.

## Motion

- Hover colour transitions: 300ms, `cubic-bezier(0.4, 0, 0.2, 1)`. These were measured on the reference buttons.
- Entrance: 700ms ease-out-expo (`0.16, 1, 0.3, 1`), fade plus 24px rise, once per element.
- Dropdowns: 200ms fade plus 8px slide; close after a 140ms grace delay.
- Hero demo: four-stage loop (2.6s / 2.4s / 2.4s / 3.2s).
- Diagram connectors draw as the section scrolls through the viewport.
- Only `transform`, `opacity` and `stroke-dashoffset` are animated.

### Reduced motion

`prefers-reduced-motion: reduce` shows final states: the hero demo settles on its last frame, counters stop, the ticker stops scrolling, connectors render fully drawn, entrances render in place, and CSS transitions collapse to near zero.

## Accessibility

Dropdown triggers are buttons with `aria-expanded` and `aria-controls`; Escape closes and returns focus. The mobile drawer is a labelled dialog. The duplicated ticker content is `aria-hidden`. Form fields have labels and live-region messages. A skip link precedes the header.
