# ConsumerShield handoff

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
