# ConsumerShield handoff

## Final stabilization (2026-12-11)

This section supersedes the older sections below where they disagree.

Verdicts. Hackathon demo: GO, using the local production server, the sample receipt as a fallback, and a human reviewing every extraction. Unrestricted public production: NO-GO, for the reasons in "Still open".

Gates on the final code: 162 unit tests in 17 files, 60 browser tests (Playwright, one worker), 7 of 7 benchmark files including live CPSC/FDA, lint with no problems, typecheck clean, both `npm audit` runs report 0 vulnerabilities, production build passes.

Fixed in this pass:
- Upload errors. A fetch failure, a cancelled request and an unreadable server reply are now three different messages. The extract route always answers with a JSON envelope, so a crash no longer shows as "We could not reach the server".
- Cancel. Leaving or resetting the scanner aborts the request, and a Cancel button appears while reading. Six aborted uploads left the server healthy and answering at normal speed.
- 12 MP phone photos. The browser scales JPEG and PNG files to at most 3000 px on the long edge before upload, so they stay under the server's 12 MP and 6 MiB limits. Server limits are unchanged.
- Truncated store names. A final word cut by at most two letters, with at least four kept, now matches a known store ("APPLE STOR"). "Apple Market" and similar look-alikes still do not match.
- Axe contrast. The scanner accessibility test waited on nothing and measured text while it was still fading in. It now waits for finite animations to finish. The assertions are unchanged.
- Test isolation. Browser tests run one at a time, each as its own client, because the server admits two extractions at once and allows ten uploads a minute per client by design. Only the test server sets `TRUST_PROXY_HEADERS=1`.
- Stale server. `next dev`, `next build` and `next start` share `.next`, so a build under a running server breaks it. Run the demo server from a separate checkout or copy.

Still open:
- Only synthetic receipts and generated phone-style photos were tested. No real phone photos, no human-timed run.
- Abbreviated product names still recall poorly (15 of 40 within the top 3). Heavy blur is unreadable.
- Not covered: ingress abuse controls, load testing on the target host, Safari and Firefox, Node 22.
- The 6000 px and 12 MP server limits still reject very large files that are not JPEG or PNG-decodable in the browser (HEIC is refused with a message).

## Final release audit

The code reviewed for this release is `82292671eced17f483830960940306148572cb61`. It includes scanner `10f1583`, integration `bd73a30`, and backend audit fixes `c1939ed`. The release documentation commit changes only Markdown.

Controlled hackathon demo is a conditional GO with the rehearsed local production backend and a sample fallback. Full scanner browser acceptance and hosted demo readiness remain open. Public production is NO-GO pending browser accessibility, host resource and load validation, ingress abuse controls, and better evidence for real receipts and abbreviated product names.

## Storage v2 (P0 of the feature phase)

Saved purchases now live under `consumershield.purchases.v2` as `{version: 2, purchases}`. The first load migrates `consumershield.demo.v1` row by row: valid rows are kept, rows that cannot be read go to `consumershield.quarantine.v1` (never dropped), and v1 is deleted only after v2 has been written and read back. Corrupt data shows a notice and is never replaced by demo data. A full or blocked browser store keeps the old data untouched, keeps changes in memory and says so. "Reset demo" replaces only demo, sample and demo-upload rows and keeps every scanned purchase.

Each scan gets a random `receiptId`; each line has `lineKey = receiptId:index`. Each saved line also keeps the policy basis, caveats (including per-item return restrictions) and official source with its retrieval date, the recall notice source and id, the day recalls were checked, and whether that check was partial. Claim messages are not stored: older saves lose theirs on migration and the dashboard rebuilds the text from the saved merchant, date and item. Receipt images and raw OCR text were never stored.

Not done in P0: `warrantyMonths` is still 0 for scans (the warranty end date is what is saved), policy `retrievedOn` values are still set per rule in `policy-data.ts` with no staleness check, and repeated failed rewrites of a v2 list with an unreadable row can add duplicate quarantine entries until the 200-entry cap.

## Local scanner integration

Local branch `integration/scanner-api-free` combines scanner 10f1583 with backend checkpoint 1ee1e9d. ScannerFlow owns upload, review, protection and saving. The old UploadFlow has no callers and was removed. Extraction takes only a file. Review preserves editable barcode fields. Claims use a receipt line index to separate equal names.

Lint and typecheck passed. All 129 tests passed in isolation after one OCR test timed out during concurrent runs. The 24 synthetic multipart workflows passed with real OCR, simulated corrections and empty recall fixtures. Median 480 ms, p90 4881 ms, maximum 14377 ms. A separate regression checks captured CPSC evidence and per-line claims. Live services were not reassessed here.

Browser acceptance remains open. Chromium could not register its macOS Mach port. The suite reported 33 launch failures and three cases that did not run. Verify checkbox enforcement, card expansion, animations and dashboard reload on an unrestricted host before judging.

## Historical evidence from before integration

The earlier verdict, hosted model instructions, limits and test totals below are superseded. See API_CONTRACTS.md for current limits and DEPLOYMENT.md for keyless startup.

Verdict (2026-12-11): GO for the hackathon demo. NO-GO for unrestricted public production until the open items below are closed. Nothing is deployed or pushed.

## Verified this pass (unrestricted host)
- `npm test`: 80 passed. `npm run bench`: 7 passed including live CPSC/FDA. `npx playwright test`: 37 passed (28 existing plus 9 new in tests/e2e/workflow.spec.ts). Typecheck clean, lint 0 errors and 0 warnings, production build succeeds, `npm audit` 0 vulnerabilities.
- The 28 browser tests that failed in the Codex sandbox (Chromium Mach port) now run and pass.
- Real upload to claim verified in a browser for three receipts not used by earlier tests (r07, r13, r20). Results differ per receipt, no console errors, no guaranteed-refund wording. Protection outage keeps corrections and shows no results. Extraction outage shows an error with no sample data. Hosted AI is never called without consent. Sample demo works with all APIs blocked.
- One UI change: ScanDemo shows a muted line when hosted Claude reading is not configured.

## Still open
- Only synthetic receipts tested. No real phone photos, no human-timed run. Heavy blur is unreadable; review is mandatory.
- Hosted extraction untested (no ANTHROPIC_API_KEY or ANTHROPIC_RECEIPT_MODEL).
- Public production needs distributed rate limits, billing access control, provider retention review, adversarial PDF resource testing (see SECURITY_AUDIT.md).
- Git history starts at 2026-12-11. Before that the project had no repository, so earlier Claude Code and Codex work is in the baseline commits.

## Below: backend notes from the previous pass (the browser and verdict lines there are superseded by this page)

## Implemented
Stream body limits + read deadline; cross-origin rejection; safe default proxy-header handling; bounded OCR queue/timer cleanup; PDF page cap before hosted processing + loading-task cleanup; schema-validated extraction and claim output; malformed recall/404 failure handling; fixed-origin HTTPS no-redirect fetches; bounded item concurrency; preserved merchant suffixes; arithmetic-confirmed quantity continuations; size/model separation; explicit auto-extraction review notice; typed claim response exposed to frontend client; hosted extraction now requires an explicitly configured model rather than a guessed default. No visual changes.

## Current evidence
80 unit/API/security tests passed on the latest completed run. Typecheck passes; ESLint has two existing warnings. Full benchmark suite: 7/7 tests pass, including live receipt-to-claim verification. See BENCHMARKS.md for current results. Latest exact extraction/workflow/controlled-grounding metrics in web/BENCHMARKS.md and bench/results-*.json. Earlier 79.2% fully-correct claim used an incomplete metric and is superseded.

Original five OCR failures investigated using captured synthetic OCR and PSM 6/11 experiments. Heavy blur cannot be reliably recovered by tested settings. Seven strict failures remain after correcting merchant and quantity parser defects; human verification remains mandatory. Do not invent missing prices or dates.

## Current completed gates and blockers
- Production build, typecheck and lint pass (2 existing warnings). Full and production npm audits report 0 vulnerabilities. Official CPSC and FDA requests succeed this pass.
- Live recall benchmark: 40 notice-derived positives, full-name recall@3 97.5%, abbreviated recall@3 35%; no unavailable lookups. DREO DR-HSH015 returns a listed candidate; captured official fixture retained with provenance.
- Live receipt-to-claim benchmark now exercises original r02-clean pixels, OCR, verified schema, actual official recall requests and claim output. One sample, simulated user acceptance, excludes browser/transport and human review. Exact latency in results-live-workflow.json.
- Abbreviated recall matching and blurred OCR remain weak: seven strict extraction failures, 4/4 heavy-blur failures. Human review mandatory. No automatic correction from labels.
- Hosted inference key/model pair absent; billing access control, provider retention, distributed ingress limits and adversarial PDF resource testing remain public-production gates. No authentication/database infrastructure was invented for the hackathon.

## Additional fixes in this pass
Recognition timeout includes worker initialization; late workers are disposed without blocking queue recovery. Shared 25-second official lookup budget caps batched retries. Oversize body rejection no longer waits for malicious stream cancellation. Regression coverage includes all three cases and captured official model matching. No frontend design changes.

## Files and commands
Backend: src/lib/intel/{http,ratelimit,ocr,extract,parse,validate,schema,vision,recalls,protect,match,claims,client}.ts; extract/protect routes. Tests: api.test.ts, security.test.ts, claims.test.ts; benchmark scoring/workflow/grounding/diagnostic experiments; test alias configuration; .env.example. Docs: BENCHMARKS.md, SECURITY_AUDIT.md, FRONTEND_HANDOFF.md and API_CONTRACTS.md. Exact unrestricted-host commands for all blocked gates are in BENCHMARKS.md. No database/migrations or configured formatting command exists. npm ci offline dry-run is not a clean-install proof.

## Protection Timeline and dashboard (P1)

- Shared logic: `src/lib/timeline.ts` derives every milestone. `alerts.ts` reads the same events, so alert days and timeline days cannot drift.
- Status words live in `src/lib/protection-copy.ts`: verified, estimated, reported (not confirmed), expired, unknown. Expired is computed from the date, not the saved word.
- `verification` ("verified" | "reported") is now saved with each policy source so a reported warranty shows as reported.
- Policy sources read more than 90 days ago show a "may be out of date" note.
- Dashboard groups lines by `receiptId`, sorts by soonest open deadline. Demo rows get no header and are labelled Demo.
- UI: `ProtectionTimeline.tsx` (horizontal from md, vertical below, evidence panel, `layoutId` selection ring, `pathLength` rings), `PurchaseCard.tsx`, `TrustGlyph.tsx`, `TrustChip.tsx`.

TDD evidence (branch `feat/p1-timeline`): RED = `timeline.test.ts` (missing module) and `timeline.spec.ts` (10 of 12 failing). GREEN = tsc and eslint clean, 201 unit tests, 77 Playwright tests (scanner, photos, workflow, health, site, storage, timeline, axe, reduced motion, 320 px overflow). Coverage was not measured.

## Recall Radar (P2)

- `src/lib/recall-radar.ts`: pure state (`radarState`), wording (`noMatchLine`), ordering, and `interpretRecheck`. All words live in `protection-copy.ts`.
- States: listed, possible, none found, incomplete, unavailable, not searched, not checked, demo. FDA matches are always "possible" and link to "Search FDA for this product". "No listed recall found" names only the sources that answered and the day, and says it is not a safety result.
- Saved notices now keep hazard, remedy and why they matched. The searched sources are saved as `recallSources`.
- Re-check posts a one-line receipt (name, merchant, date, price, plus the saved model and barcode when the receipt line had them) to the existing `/api/protect`. It merges: it adds notices and never removes an earlier match. Older saves have no model or barcode and re-check by name. Unavailable, rate-limited and failed re-checks change nothing saved.
- The radar sweep and the pulsing dot run only while a real request is in flight. At rest nothing moves. Nothing runs in the background.
- UI: `RecallRadar.tsx` (owns request state), `RadarDial.tsx`, `RecallCard.tsx`.

TDD evidence (branch `feat/p2-recall-radar`): RED = `recall-radar.test.ts` (missing module), a `save.test.ts` case (no hazard saved), and `radar.spec.ts` (failing before the UI). GREEN = tsc and eslint clean, 222 unit tests, 93 Playwright tests (16 new radar tests with axe, reduced motion, 320 px). Coverage was not measured. Browser tests mock `/api/protect`; no real CPSC or FDA request was made by P2 tests.

## Claim Builder (P3)

- Real scans open a three-step workspace (`ClaimWorkspace.tsx`): Check (eligibility, official source, instructions), Evidence (on file vs you bring, optional details), Message (editable draft, copy). Each purchase card with saved claims has "Build a claim"; alerts still open the same sheet.
- Pure model: `src/lib/claim-workspace.ts` (`buildWorkspace`, `buildDraft`, `cleanDetail`). Wording in `protection-copy.ts`.
- `ClaimGuidance.stepOrigins` marks each step "source" or "ours". Policy basis and caveats are our wording, so they are "ours". Only a notice's own remedy text is "source". Facts are labelled from your receipt, from the official source, or worked out by ConsumerShield.
- Unknown eligibility shows no date. Expired is never called eligible. Draft wording is per kind: return/exchange, warranty remedy, or "whether any recall notice applies and what remedy it offers".
- Privacy: typed details, ticks and the draft live only in component state. Only claim status (reason, startedOn, sent) is saved. A browser test scans local and session storage for typed secrets.
- Independent Opus review found 12 issues (mis-attributed source text, reported sources, fact origins, dates in unknown state, wording, FDA shared link, stale edits, sent status reset, cleaning, keys, panel name). All were fixed with tests.

TDD evidence (branch `feat/p3-claim-builder`): RED = `claim-workspace.test.ts`, `claim-origins.test.ts`, `claim-builder.spec.ts` (14 failing), then the review cases (9 failing). GREEN = tsc and eslint clean, 255 unit tests, 111 Playwright tests (18 claim builder). Coverage not measured. One OCR unit test (`audit-regressions`) failed once under load and passed on rerun.

## Integration and polish (P4)

Gates on this code (2026-12-12): typecheck clean, lint clean, 265 unit tests in 24 files, 122 browser tests (Playwright, one worker, including axe on every new state), `npm audit` 0 vulnerabilities, production build compiles. `npm run bench` ran 7 of 7 files, but see the recall note below.

What changed:
- The scanner now hands off to the dashboard. After "Save to my dashboard" the app opens `/app?saved=<receipt id>`. The dashboard shows a "Saved N items from <store>" notice with the scanner's shield mark, scrolls to that receipt, outlines it and opens its first item's timeline. The id is a random id, never receipt content. It is matched only against receipts on file, and anything else in the address is ignored. The router then removes it from the address, so a reload does not announce the save again (`src/lib/handoff.ts`).
- The dashboard has a skeleton while storage is read. It is in the server HTML, so there is no bare "Loading" text and no layout jump.
- The dashboard heading row has a primary "Scan a receipt" button, so scanning is always one click away.
- The header marks Dashboard as the current page and drops its own "Open dashboard" shortcut while you are there.
- The "made up" demo notice shows only while starter rows are on the dashboard. "Reset demo" stays available, since it restores the starter examples.
- Re-check now sends the saved model and barcode (P3 follow-up, `aa758ad`).

Audited and left alone: animation easing. Reveals share one expo-out curve and layout moves use springs, so nothing was changed.

Recall benchmark note. The 2026-12-12 benchmark run happened while the CPSC recall API was returning its own database error as an HTTP 200 record, so that run saw 0 feed notices. Its result files were not committed. The committed `bench/results-*.json` are from the last run with CPSC up (recall@3 on full names 97.5%, abbreviated 37.5%). The app treats that CPSC error record as "unavailable", never as "no recall found" (`intel.test.ts`). No live CPSC lookup has been verified end to end since the outage began.

Still open: scanned purchases saved before P0 have no stored sources, FDA coverage is food only, and unrestricted public production stays NO-GO for the reasons in "Still open".

## Frontend polish (P5)

Frontend only. No backend, pipeline or storage change.

- Design system: lime is for action and activity only (primary buttons, scan beam, nav indicator, filter pill). It is never a status colour. Motion tokens live in `src/lib/motion.ts` and `globals.css` (150 / 280 / 420 ms, one layout spring) and are checked by `src/lib/design-tokens.test.ts`.
- Landing: product-first hero with one lime "Scan a receipt" button and the scanner at `#scan`. A pinned, scroll-driven story (`ReceiptToProtection.tsx`) turns a made-up receipt into return, warranty and recall panels. It is labelled illustrative. It only pins at 1100px and wider. Below that it is a plain stack. With reduced motion it is also a plain stack. `EvidenceLimits.tsx` names the sources and what the product cannot tell you. The fake usage ticker was removed.
- Scanner: shield works while reading, completion titles say "finished with gaps" when a check did not finish, and save can jump straight to a claim or Recall Radar.
- Dashboard: four real count tiles (counted up once, screen readers get the final number), filter chips with one shared-layout pill, plain-text search, and a "no match" state. Logic is in `src/lib/dashboard-view.ts`.
- Header: one shared-layout indicator under the current page or the open menu.
- Tests: `tests/e2e/landing.spec.ts` (new), plus additions to `integration.spec.ts`. The `settled` helper in `scanner.spec.ts` ignores scroll-linked animations, which only finish at the end of a scroll.
- Measurements and screenshots: `docs/design/before`, `docs/design/after`, `docs/design/walkthrough/receipt-to-dashboard.webm` (synthetic benchmark receipt, real pipeline). Re-measure with `node scripts/ui-measure.mjs <url> <dir>`.

Known limits: the recall services (CPSC) were down during testing, so the walkthrough shows the honest "finished with gaps" outcome. The timeline, Recall Radar and Claim Builder were audited and left as they were.
