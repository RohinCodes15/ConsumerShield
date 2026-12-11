# ConsumerShield

Scan a receipt. ConsumerShield tracks return windows and warranties, flags possible recalls, and drafts the message to ask for a refund.

Built for the Creators AI Winter Challenge. This is a working front-end prototype. **All receipts, purchases and recall notices are synthetic demo data.** No real recall database, store policy or OCR is connected, and no refund is ever guaranteed.

## Try it in 30 seconds

```bash
cd web
npm install --legacy-peer-deps
npm run dev          # http://localhost:3000
```

1. Click **Scan a sample receipt**. A made-up receipt is "read" and its return and warranty dates appear.
2. Click **Save to my dashboard**. The dashboard ranks what needs attention.
3. Open any alert. A plain message is drafted, with a list of what to bring. Copy it and mark it sent.

Data lives only in your browser (`localStorage`). **Reset demo** on the dashboard restores the starter data.

## What is real and what is not

| Real, tested logic | Demo only |
| --- | --- |
| Return-window and warranty date math (`src/lib/dates.ts`, `alerts.ts`) | Receipt reading: the scan shows a made-up sample; uploaded files are not read |
| Alert ranking, claim drafting, storage validation (`src/lib/*`) | Recall matches: two invented notices matched by product name |
| Dashboard, claim flow, accessibility, reduced motion | Store terms: sample return and warranty periods |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint, `tsc --noEmit` |
| `npm test` | Vitest unit tests for the date, alert, claim and storage logic |
| `npm run test:e2e` | Builds, serves on :3100 and runs Playwright (flows, mobile overflow, reduced motion, axe) |
| `npm run build` | Production build |

## Layout

- `src/lib/` pure logic and the browser store
- `src/components/header`, `hero`, `sections` the landing page (mega-menu header, hero scan stage, ticker, bento cards, picker, diagram, footer)
- `src/components/scan` receipt scan demo, `dashboard` alerts, purchases and claim sheet
- `src/components/ui` shared button, icon, wordmark, reveal

Next.js 16, React 19, Tailwind CSS 4, TypeScript, motion. Type is Geist.

## Repository layout

- `web/` the app (everything above)
- `HANDOFF.md` what was built, verification evidence and limitations
- `DESIGN_SYSTEM.md`, `REFERENCE_AUDIT.md` notes from the earlier layout study this UI is built on
- `screenshots/consumershield/` screenshots at 390, 768, 1024, 1440 and 1920px
- `screenshots/recon/` captures of the earlier layout study
- `archive/ramp-study/` source snapshot of that earlier study

License: see `LICENSE`.
