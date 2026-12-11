# Handoff

ConsumerShield is a front-end prototype for the Creators AI Winter Challenge, built **on top of the Ramp-inspired reconstruction** (Next.js 16, React 19, Tailwind 4, TypeScript, Geist). The reconstruction's page structure, mega-menu header, hero stage, live ticker, stat strip, bento cards, recommendation picker, scroll-drawn diagram, feature panel, CTA band, settings card and dark footer are all kept and re-skinned with original ConsumerShield branding and copy. Nothing is committed, pushed or deployed.

**All receipts, purchases, store terms, recall notices and ticker numbers are synthetic demo data.** No recall database, store policy source or OCR is connected.

## Run it

```bash
cd web
npm install --legacy-peer-deps   # vitest's peer range conflicts with @types/node 20
npm run dev                      # http://localhost:3000
npm run lint && npm run typecheck && npm test
npm run test:e2e                 # builds, serves on :3100, runs Playwright
```

`web/README.md` is the GitHub-facing summary.

## Landing page (`/`), section by section

| Section | Ramp pattern kept | ConsumerShield content |
| --- | --- | --- |
| Header | Hover mega-menus, Escape returns focus, mobile drawer, dark over footer | Product and Learn menus, Dashboard link |
| Hero | Eyebrow counter, large headline, hero stage | Counter shows purchases saved on this device. The stage is the **interactive receipt scan** |
| Ticker | Fixed bottom marquee, hides after the hero | Labelled "Simulated counter" with synthetic numbers (hidden below 768px) |
| Stat strip | Tile row plus dark tile | Six things it watches, plus "Nothing is sent for you" |
| Bento cards | Five cards with app-window mockups | Receipts, return windows, warranties, price drops, claim help |
| Recommendation band | Chip picker with validation | Enter an item, pick worries, get matching tools. Matches demo recalls by name |
| Diagram | Scroll-drawn dashed paths, floating cards | "Deadlines scattered everywhere" |
| Feature panel | Large type, video-style panel | Claim help, with a real sample draft in a dialog |
| CTA band, settings card | Gradient band, workflow card | Alert-timing preview (labelled preview only) and a privacy card |

## The product flow

1. **Scan** (hero stage): "Scan a sample receipt" reads a made-up receipt, or accepts a photo/PDF that is **not read** and says so. It shows return-by and warranty dates and the most urgent alert, then **Save to my dashboard**.
2. **Dashboard (`/app`)**: ranked alerts (three, then "Show more"), expandable purchases, a permanent demo-data banner and **Reset demo**.
3. **Alerts**: return windows, warranty ends, price drops (a question to ask, never a promise), and demo recall matches badged "Demo notice".
4. **Claim sheet**: an editable plain message, what to bring, **Copy message**, **Mark as sent**, **Change request**. Nothing is sent to a store.

Logic lives in `web/src/lib/` (dates, purchases, alerts, claim, storage, store) and is unit-tested.

## Verification

| Check | Result |
| --- | --- |
| `eslint .`, `tsc --noEmit` | clean |
| `npm test` (Vitest) | 15 of 15 |
| `npm run build` | succeeds, `/` and `/app` prerendered |
| Playwright e2e (Chromium) | 25 of 25 on the final run (the 24-test suite was run five times in a row green after fixing a flaky axe test; the 25th test was added afterwards and has run once): scan to save, bad file type, upload, header menu hover/keyboard/Escape focus return, mobile menu, ticker visibility, hero counter, recommendation picker validation and demo-recall match, alert-timing preview, sample dialog, dashboard alerts and claim flow, reload persistence, corrupt storage, no overflow at 390px, reduced motion |
| axe (WCAG 2 A/AA) | no serious or critical violations on `/`, `/app`, claim dialog |
| Screenshots | `screenshots/consumershield/cs-{390,768,1024,1440,1920}-*.png`; I looked at 1440 and 390 landing, scan, dashboard and claim, plus lower sections |

## Motion pass

Research record, with component names, URLs, repos and licences: `COMPONENT_RESEARCH.md`. **No third-party component code was copied.** All motion is original CSS in `web/src/app/globals.css` plus the already-installed `motion` package.

| Goal | What changed | Where |
| --- | --- | --- |
| Hero | Headline blurs in word by word on load. The `h1` keeps an `aria-label`, the animated spans are `aria-hidden` | `Hero.tsx`, `animate-word-in` |
| Scan visualization | Sweep bar as before, plus each receipt line highlights as the sweep passes. Results then fade in field by field | `ScanDemo.tsx`, `animate-row-read`, `animate-field-in` |
| Page transitions | Each route fades in | `app/template.tsx`, `animate-page-in` |
| Microinteractions | Press-scale on buttons; dialogs fade and scale in | `active:scale-[0.98]`, `dialog-in` |
| Mobile | Bento cards become a snap-scroll row below `lg` instead of a ~3,000px stack | `Platform.tsx` |
| Typography | `text-wrap: balance` on headings, `pretty` on paragraphs | `globals.css` |
| Reduced motion | Global rule now also zeroes `animation-delay`; scan highlight skipped via `useReducedMotion` | `globals.css`, `ScanDemo.tsx` |

Lighthouse (local production build, headless Chrome, mobile preset): `/` and `/app` score 100 in performance, accessibility, best practices and SEO; `/` LCP 0.9 s, CLS 0, TBT 60 ms; `/app` LCP 0.8 s, CLS 0, TBT 30 ms. The desktop preset also scores 100 on `/`. One cold first run of `/` failed with `NO_FCP` and passed on re-run.

Test note: the claim-dialog axe test now waits for animations to settle (`Promise.allSettled` over `document.getAnimations()`). Without it axe sometimes measured contrast mid-fade.

## Design review

Two Opus-model reviews were run (one on the earlier simplified build, one on this Ramp-structured build). Applied from the second: header made opaque, ticker relabelled "Simulated counter" and renamed "Sample notices checked", ticker hidden on small screens, the leftover corporate payment card replaced with a return alert, diagram label overlap fixed, "$0.00" lines shown as "Included", the expired vacuum warranty shown as ended, price-drop card labelled "Sample data" with a neutral chart, and one primary button per area in the header and hero.

Not applied (second review), deliberately: cutting the stat strip, bento or CTA bands to shorten the page. They are the Ramp structure this build is meant to preserve. The reviewer's other point, a long stack of cards on mobile, is unaddressed. The fixes were checked with the test suite, not re-reviewed.

Third Opus review (motion pass). Applied: hero primary button restored (header "Scan a receipt" demoted to dark so one blue button shows), "Demo" badge used for all dashboard rows, "Reset demo" no longer wraps, Warranties row switches to three columns at `xl` instead of `lg`, card fade starts lower so mock buttons do not look disabled, ticker relabelled "Example numbers, not real usage" and shown only from `xl` (1280px) up so it cannot cover the scan panel buttons. Not applied: deleting the ticker, which the reviewer preferred. It stays because it is part of the Ramp-inspired structure; it is labelled as example numbers.

## Limitations

- **Not a real product.** Receipt reading, recall data, store terms and the ticker are simulated. An uploaded file is never opened or sent.
- **Single device.** Data is in `localStorage` only.
- **Page length.** The landing page is long for a "five-second" product. Keeping Ramp's structure trades some simplicity for fidelity.
- **Alert-timing card is a preview.** The dashboard uses fixed 14-day (returns) and 30-day (warranty) windows.
- **Lighthouse and performance traces were not re-run** on these pages.
- **Chromium only.** No Firefox, Safari or real-device check. I did not open every 768 and 1920 capture.
- **`DESIGN_SYSTEM.md` and `REFERENCE_AUDIT.md` still describe the Ramp study**; tokens in `globals.css` are now ConsumerShield's.
- **Full-page screenshots** show a blank band because scroll reveals do not fire in them; viewport shots after scrolling show the sections.
- The earlier simplified version is not kept. The original Ramp reconstruction is archived in `Consumer Shield/_archive-ramp-study/`.
