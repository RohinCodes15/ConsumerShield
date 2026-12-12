# Verification evidence

## Final stabilization run (2026-12-11)

- Unit/API/security: 162 passed in 17 files. Lint clean, typecheck clean. Production build passes. `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities.
- Browser: 60 passed with `npx playwright test` (one worker). Covers desktop, mobile and reduced motion with console, hydration and network error checks, no horizontal overflow from 320 to 1440 px, a 12 MP photo, repeated uploads, cancel, invalid files, axe on the landing page, the app page, the scanner and the claim dialog.
- Benchmarks: `npm run bench` 7 of 7 files passed. Synthetic extraction on the three sets: fully correct receipts 79.2% (receipts), 70.8% (holdout), 75.0% (holdout2); merchant 100% on all three. Live CPSC: recall@3 97.5% for full names, 37.5% for abbreviated names (15 of 40). 24 synthetic workflows: median 316 ms, p90 4467 ms, max 5199 ms. Everyday-product probes: no false listings.
- Live checks against a production server: six aborted uploads did not slow later requests; a 6-page PDF, a text-less PDF and a 2.2 MB PDF were each refused with a specific message; a one-page text PDF read in 85 ms.

## Final release audit

The clean checkout passed npm ci, 140 unit tests across 13 files, lint, typecheck, production build and both npm audits (zero known vulnerabilities). The browser suite scheduled 38 cases. Chromium failed at launch for 35, and three serial cases did not run. No browser assertions executed.

The most recent extraction and recall reruns are recorded below and in the committed JSON. All three synthetic sets scored 54/72 combined, with 0/12 heavy-blur receipts fully correct. Live recall@3 was 39/40 for full names and 15/40 for abbreviations. Of 21 everyday probes, zero were listed and four returned possible candidates. The earlier 24/24 receipt-to-claim run used simulated user corrections and empty upstream fixtures.

The integrated production HTTP smoke measured 162 ms server startup, 722 ms first extraction and 272 ms median across five warm extractions. The standalone backend profile peaked at 355.9 MiB RSS, excluding Next.js overhead.

## Post-integration audit, 2026-12-12 UTC

All 140 tests passed across 13 files. Lint and typecheck passed. Both full and production npm audits reported zero known vulnerabilities.

| Synthetic set | Met all scoring criteria | Median ms | p90 ms | Max ms |
|---|---:|---:|---:|---:|
| Development | 19/24 | 350 | 4797 | 5033 |
| Holdout | 17/24 | 313 | 3658 | 4493 |
| Holdout 2 | 18/24 | 312 | 4628 | 4966 |

Combined 54/72. Item names use Dice similarity >=0.7. The score does not validate every identifier. Checks flagged 12/18 incorrect drafts. Heavy blur scored 0/12. Review remains mandatory.

Live CPSC benchmark used 40 notice-derived positives from 978 notices. Recall@3 was 39/40 full and 15/40 abbreviated. Of 21 everyday probes, four had candidates and zero were listed. No unavailable lookups. These probes do not establish real-world precision. The DREO workflow produced one recall claim in 8987 ms including 591 ms extraction after simulated model correction. Controlled fixtures scored 3 TP, 3 TN, 0 FP, 0 FN.

Run npm run bench -- bench/extraction.bench.ts with BENCH_CORPUS set to receipts, holdout and holdout2 in turn. Run npm run bench -- bench/recall.bench.ts bench/live-workflow.bench.ts bench/grounding.bench.ts for recall evidence. Browser acceptance remains open.

## Earlier scanner integration

Local branch `integration/scanner-api-free` combines scanner 10f1583 with backend checkpoint 1ee1e9d. ScannerFlow owns upload, review, protection and saving. The old UploadFlow has no callers and was removed. Extraction takes only a file. Review preserves editable barcode fields. Claims use a receipt line index to separate equal names.

Lint and typecheck passed. All 129 tests passed in isolation after one OCR test timed out during concurrent runs. The 24 synthetic multipart workflows passed with real OCR, simulated corrections and empty recall fixtures. Median 480 ms, p90 4881 ms, maximum 14377 ms. A separate regression checks captured CPSC evidence and per-line claims. Live services were not reassessed here.

Browser acceptance remains open. Chromium could not register its macOS Mach port. The suite reported 33 launch failures and three cases that did not run. Verify checkbox enforcement, card expansion, animations and dashboard reload on an unrestricted host before judging.

## Historical evidence from before integration

The earlier verdict, hosted model instructions, limits and test totals below are superseded. See API_CONTRACTS.md for current limits and DEPLOYMENT.md for keyless startup.

## Gates (latest pass)
- Unit/API/security: 80 tests passed across 7 files; TypeScript passes, lint clean (0 errors, 0 warnings).
- Production build succeeds, including page generation and route compilation. Earlier font DNS/port failures no longer reproduce for build/server startup.
- Full and production npm audits: 0 reported vulnerabilities; advisory request succeeded this pass.
- Full browser suite (`npx playwright test`, run on an unrestricted host): 37 passed, 0 failed. 28 in site.spec.ts (landing, scan, dashboard, claim dialog, responsive, reduced motion, axe accessibility) plus 9 in workflow.spec.ts (unseen receipts r07, r13 and r20 through real upload, OCR, review, live CPSC/FDA protection, save and claim dialog; protection outage, extraction outage, no-consent AI, sample demo with every API blocked, 390px mobile flow). Each unseen-receipt test also fails on any browser console error. The earlier Chromium Mach port failure was a sandbox limit and does not occur here.
- Full benchmark suite: 7/7 tests pass across 7 files, no exclusions; includes live CPSC matching and live receipt-to-claim case.
- No database/migration suite or formatting script exists. Hosted key/model pair absent; real paid inference cannot be tested without account configuration and consent.

## Extraction methodology
24 original seeded synthetic images generated by bench/make-receipts.mjs; truth in bench/receipts/labels.json. Unchanged images and name similarity threshold (0.7). Now item matching also requires quantity. Fully correct now requires merchant, date, item counts/names/quantities/line totals, subtotal, tax, discount, total and printed return period. Earlier 79.2% ignored multiple fields and is not comparable.

Latest: merchant 100%, date 79.2%, total 83.3%, tax 91.7%, item precision 93.2%, item recall 76.4%, fully correct 70.8% (17/24). OCR median 303 ms, p90 425 ms, max 597 ms. All clean, rotated, low-contrast and clean-HD images now fully correct. Heavy blur remains 0/4; soft blur 1/4.

Seven strict failures remain: automatic error checks flagged six; one quantity/name mismatch was not detected. Every automatic extraction now independently carries a review-required notice. That universal notice is deliberately NOT counted as automatic error detection. Do not claim 100% error detection.

### Why 79.2% became 70.8%
Same 24 images, same OCR; only the scorer changed. The current scorer (bench/extraction.bench.ts, `allCorrect`) requires merchant, date, every item name and quantity, item count, total, tax, subtotal, discount and printed return days to be exactly right. The earlier scorer is not in this repository (it predates git history), so 79.2% (19/24) cannot be recomputed. A rerun of the current code gives 17/24 every time. Looser variants computed from the saved rows give 18/24 (75.0%), for example merchant, date and total only. The seven failures are r03, r06, r12, r15, r18, r21 and r24. Treat 70.8% as the honest figure and do not quote 79.2%.

## Original five failures
- r03-soft-blur: OCR BTL→BIL, SRS-XB13→SRS-XBL3, Dec→bec. Item-name mismatch and date uncertainty; no safe unconditional character correction.
- r06-heavy-blur: prices lose decimal digits, model corrupted, year read 2038. Cannot reconstruct from pixels with the tested OCR configurations.
- r12-heavy-blur: prices truncated, 159 misread 189, year read 2006; arithmetic flags incompleteness.
- r18-heavy-blur: three missing prices and unreadable total; missing data remains explicit.
- r24-heavy-blur: all item prices unreadable, year misread; requires new photo or user correction.
Additional issues found: merchant canonicalization removed meaningful suffixes; fixed by preserving original merchant line when not an exact canonical name. Quantity continuation lines were ignored; now accepted only when quantity × unit price exactly equals preceding line total. Size units no longer become product models. PSM 6/11 comparison in bench/ocr-settings.json did not consistently recover blurred text, so no speculative OCR fallback was shipped. No ground-truth prices or dates are injected into extraction.

## Receipt-to-claim workflow
24/24 real multipart uploads → local OCR → simulated user correction from labels → verified schema → protection route → claim schema pass. Recall responses are isolated empty fixtures. Median 305 ms, p90 432 ms, max 645 ms. This is handler-level integration, NOT browser/live-network latency; human review time excluded. Never interpret it as autonomous extraction accuracy.

## Controlled recall and claim checks
Six explicitly synthetic cases: TP=3, FP=0, FN=0, TN=3; precision=1, recall=1. Claim contract/source checks 6/6. Tiny hand-authored fixtures measure those cases only, not real-world accuracy or complete semantic grounding. Live results-recall.json was refreshed successfully: 968 feed notices, 40 notice-derived positives, full-name recall@3 97.5%, abbreviated-name recall@3 35%, no unavailable lookups. Known DREO model listed. Of 21 everyday-name probes, 4 returned possible candidates and 0 listed candidates; these probes are not independently verified negative units and cannot establish population precision. Notice-derived positives are circular and easier than receipts. Policy and warranty tests verify deterministic dates/unknowns against encoded rules, not legal eligibility or real-world policy accuracy.

## Reproduce every gate locally
```sh
cd web   # the folder containing package.json
npm ci --legacy-peer-deps
npm run typecheck
npm run lint
npm test
npm run bench
npm audit --json
npm audit --omit=dev --json
npm ls --depth=0
npm run build
npx --no-install next build --webpack
npm run test:e2e
```
Requires network access to Google Fonts, npm registry, CPSC and FDA; loopback binding and installed Playwright Chromium. If browser is absent: `npx playwright install chromium` then rerun the entire browser suite. Recreate synthetic corpus only if intended: `node bench/make-receipts.mjs`; it requires Chromium and overwrites the benchmark corpus. Do not regenerate it just to improve scores.

Direct upstream diagnostics:
```sh
curl --fail --max-time 15 'https://www.saferproducts.gov/RestWebServices/Recall?format=json&RecallTitle=Dreo'
curl --fail --max-time 15 'https://api.fda.gov/food/enforcement.json?limit=1'
```

## Live receipt-to-claim case
Added bench/live-workflow.bench.ts using unchanged synthetic r02-clean image. Actual OCR (not mock), verified schema, live CPSC/FDA lookup path and runtime-validated recall claim generation. User acceptance of the draft is simulated; no fields corrected from labels. Model assertion compares canonical OCR-confusion normalization used by the matcher (raw model reads DR-HSHO1S), then requires a listed official candidate and CPSC-sourced claim. Initial literal-spelling assertion failed; canonical identity and remedy assertions remain required. One case is demonstration evidence, not population accuracy or latency statistics. Latest rerun: extraction 523 ms, complete handler workflow 854 ms (an earlier run took 5063 ms; upstream CPSC/FDA latency varies). One sample, not a median. Machine-readable results: bench/results-live-workflow.json. Official fixture and URL provenance: bench/fixtures/README.md.

Browser acceptance: completed on 2026-12-11, see the gates list above. Rerun with `cd web && npm run test:e2e`. Receipts dated more than a few weeks ago correctly produce no alerts (return window passed), so workflow.spec.ts uses the November receipts for the claim step.

## 2026-12-12 run during a CPSC outage
`npm run bench` passed 7 of 7 files, but CPSC's recall API was returning its own database error ("The underlying provider failed on Open") as an HTTP 200 record. The recall benchmark therefore saw 0 feed notices and recorded every lookup as unavailable. Those outputs were discarded. The committed result files above are from the last run with CPSC reachable. The product treats the CPSC error record as unavailable and never as "no recall found".
