# Handoff

A Next.js 16, TypeScript and Tailwind v4 landing page that reconstructs the layout, motion and interaction patterns of the reference's public home page. All code, copy, brand ("Meridian") and imagery are original placeholders. No ConsumerShield functionality is included. Nothing is committed, pushed or deployed.

## Run it

```bash
cd web
npm install
npm run dev            # http://localhost:3000
npm run build && npx next start -p 3100
npm run lint && npm run typecheck
npm run test:e2e       # builds, serves on :3100, runs Playwright
```

## Layout of the repo

- `web/` – the app. `src/components/{header,hero,sections,ui}`, `src/lib/content.ts`, `tests/e2e/site.spec.ts`.
- `screenshots/recon/` – reconstruction at 390 / 768 / 1024 / 1440 / 1920, scroll positions 0–100%.
- `reference/` – raw captures of the reference (git-ignored; they contain its trademarks). `screenshots-ref/` pairs with `screenshots/recon/` by filename.
- `DESIGN_SYSTEM.md`, `REFERENCE_AUDIT.md` – tokens and the measured audit.
- `web/lighthouse*/` – Lighthouse reports (desktop and mobile).

## Verification evidence

| Check | Result |
| --- | --- |
| `eslint .` | clean |
| `tsc --noEmit` | clean |
| `next build` | succeeds; `/` prerendered static |
| Playwright e2e (Chromium) | 10 of 10 pass |
| axe-core on home page | no serious or critical violations |
| Lighthouse (desktop and mobile) | Accessibility, Best Practices, SEO 100 |
| Trace, desktop, no throttling | LCP 120 ms, CLS 0.00 |
| Horizontal overflow | none at 390, 768, 1024, 1440, 1920 |

The e2e suite covers dropdown hover and keyboard (with Escape and focus return), the mobile drawer, email validation, the recommendation picker, the workflow threshold control, ticker visibility on scroll, reduced motion, mobile overflow and the axe scan.

## Review pass

An independent visual review of the reference and reconstruction screenshots produced ten findings. I applied these: hero spacing and stage sizing, a plain stage with a local dot cluster, the ticker inside the page container with faded ends, a no-wrap header at 1024, hero type scale and a stacked form below 1024, a page scrim while a dropdown is open, faded and fuller feature-card mockups, and a lighter full-width recommendation band. The header already turns dark over the footer. Lighthouse and the performance trace ran before this pass; the e2e suite, lint, typecheck and build were re-run after it.

## Limitations

- **Not a pixel match.** The reference uses a commercial typeface; this uses Geist, so line breaks and widths differ slightly. No automated pixel diff was run; comparison was by eye on paired screenshots.
- **Fewer sections.** The reference's page is about 13,800px tall; this one is about 7,600px. Several feature splits and the customer-card row are omitted.
- **Simplified motion.** The reference's scroll animations are script-driven and their timings were not measurable (see `REFERENCE_AUDIT.md`). Durations here are this project's choices. The hero choreography is a four-stage loop, not a frame-accurate copy, and the globe uses procedural dots rather than real geography.
- **Product pages not inspected.** The pricing and product-page captures timed out and were not retried. Page-transition behaviour was not observed and is not implemented.
- **Navigation targets are placeholders.** Links point to `#`; only the in-page anchors work.
- **Tests are end-to-end only.** There are no unit tests and no coverage measurement, so the usual 80% coverage figure is not claimed.
- **Performance evidence is one run.** Lighthouse's performance category is excluded by the tool; the trace is a single local run on an unthrottled desktop profile. Mobile performance was not traced.
- **Chromium only.** Firefox and Safari were not tested.
- **Not checked on hardware.** The 1024px and 768px layouts and the dropdown scrim were checked in screenshots only.
