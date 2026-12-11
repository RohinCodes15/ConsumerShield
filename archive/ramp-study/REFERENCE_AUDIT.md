# Reference audit

Method: Playwright (Chromium) against the reference's public home page on 2026-12-10, scripts kept outside the project. Raw captures are in `reference/` (`data/*.json`, `shots/`, `screenshots-ref/`). That folder is git-ignored because the screenshots contain the reference's trademarks.

## Page structure (1440px, total height about 13,800px)

1. Sticky 62px header: logo, four dropdown triggers, a plain link, then Sign in / See a demo (lime) / Get started (dark).
2. Hero: live-counter eyebrow, 64px headline, one-line subhead, email pill with lime button, then a large dotted canvas with an invoice-processing animation.
3. Fixed bottom "agents at work" ticker with counters, visible only while the hero is on screen.
4. Customer proof row, then a platform section with a two-up and a three-up grid of rounded cards, each with an arrow button and a miniature product mock.
5. Recommendation picker on a soft grey photographic background.
6. "Systems that never spoke" diagram: dashed connectors between floating cards.
7. Customer story with a quote and a large media card, followed by several feature splits.
8. Call-to-action band, workflow-builder card beside a dotted globe, closing email section with a rounded bottom edge, then a dark footer with six link columns and long legal text.

## Measured values

| Item | Measurement |
| --- | --- |
| Body | 16/24, weight 400 |
| h1 | 64/64, tracking -0.01px |
| h2 | 48/50 (-0.01px), 40/42 (-0.005px), 28/32 |
| h3 (card titles) | 24/28 |
| Header buttons | 34px high, 6px radius, 12px padding, 14px text |
| Hero email button | 52px high, 8px radius, 20px padding |
| Button transition | `color` and `background-color`, 0.3s, `cubic-bezier(0.4, 0, 0.2, 1)` |
| Primary hover | `rgb(228,242,34)` to `rgb(245,255,120)` |
| Dark button hover | `rgb(26,25,25)` to `rgb(32,32,32)` |
| Palette (by use) | `#0c0a08`, `#ffffff`, `#f4f2f0`, `#d2cecb`, `#e5e7eb`, `#e4f222`, `#1a1919`, `#141414` |
| Side margin | 64px at 1440 (1312px content) |
| Dropdown panels | Full container width, anchored at y=62, heights 362–619px, featured card on the right |
| Page height | 13,801 (1440), 14,551 (390), 12,765 (1024), 13,901 (1920) |
| Horizontal overflow | None at any tested width |

## Behaviours observed

- Dropdowns open on hover and on keyboard Enter; the trigger exposes `aria-expanded` and `aria-controls`. At 100ms the panel was already fully open, so the entrance is fast.
- Mobile (390px): a full-height menu with expandable rows and stacked buttons.
- The header turns dark while overlapping the footer. The footer is in normal flow, not sticky.
- No smooth-scroll library, GSAP or Framer global is present; scrolling is native.
- Counters in the hero eyebrow and ticker tick continuously.

## Not measured

- `document.getAnimations()` returned nothing at any scroll position, so the scroll-driven effects are script-driven. Their durations and easings were observed in screenshots only; the values in `DESIGN_SYSTEM.md` for those are this project's own choices.
- Pricing and product-page captures timed out and were not retried, so those pages informed nothing here.
- Authenticated product screens were not inspected.
- Page-to-page transitions were not observed.
