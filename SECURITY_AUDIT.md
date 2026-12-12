# Engineering security review

> Update 2026-12-11: after the final stabilization pass, 162 unit tests, 60 browser tests and 7 benchmark files pass, and both `npm audit` runs report 0 vulnerabilities. Verdicts are unchanged: public production stays NO-GO. See HANDOFF.md.

## Final release audit

A clean checkout at 8229267 contained 227 tracked files, including the lockfile, 72 synthetic receipt images and their labels, the official recall fixture, and all scanner and backend tests. Pattern checks across reachable commits found no common provider tokens, embedded URL credentials or private keys. The only tracked environment file is .env.example. Runtime reads only the optional TRUST_PROXY_HEADERS flag. The scan covers recognizable credential formats. Both npm audits reported zero known vulnerabilities. Public production remains blocked by browser acceptance, ingress abuse controls, and host-level resource validation.

## Post-integration audit, 2026-12-12 UTC

The integrated backend retains a 45-second OCR budget across queue, image preparation and recognition. Late startup cannot begin an expired read. Sharp cancellation now avoids emitting an unhandled stream error. Native cleanup can outlast the response deadline. One PDF worker accepts up to 2 MiB, five pages and 100,000 characters, with a 10-second timer and 96 MiB old-generation limit. The slot recovers after shutdown errors. Heap limits do not cap total native RSS.

Local extraction passed with the provider key absent and application fetch disabled. Live recall checks use public endpoints. CPSC queries now use ProductModel and UPC, including both when supplied. Size tokens and conflicting brands cannot establish a listed model. Truncated FDA codes cannot manufacture exact barcode evidence. FDA matches remain possible. Item-specific exclusions include gift card variants. Warranty rules require manufacturer and category evidence and exclude common accessories.

140 tests passed. Both npm audits reported zero known vulnerabilities. PDF text extraction passed with a standardFontDataUrl warning. Process-local throttling, native memory and public-host load remain deployment risks.

## Earlier scanner integration

Local branch `integration/scanner-api-free` combines scanner 10f1583 with backend checkpoint 1ee1e9d. ScannerFlow owns upload, review, protection and saving. The old UploadFlow has no callers and was removed. Extraction takes only a file. Review preserves editable barcode fields. Claims use a receipt line index to separate equal names.

Lint and typecheck passed. All 129 tests passed in isolation after one OCR test timed out during concurrent runs. The 24 synthetic multipart workflows passed with real OCR, simulated corrections and empty recall fixtures. Median 480 ms, p90 4881 ms, maximum 14377 ms. A separate regression checks captured CPSC evidence and per-line claims. Live services were not reassessed here.

Browser acceptance remains open. Chromium could not register its macOS Mach port. The suite reported 33 launch failures and three cases that did not run. Verify checkbox enforcement, card expansion, animations and dashboard reload on an unrestricted host before judging.

## Historical evidence from before integration

The earlier verdict, hosted model instructions, limits and test totals below are superseded. See API_CONTRACTS.md for current limits and DEPLOYMENT.md for keyless startup.

NO-GO for public production assurance. Source-level review plus regression tests completed for current stateless backend; not a third-party penetration test or proof that all vulnerabilities are absent.

| Area | Finding, treatment and remaining risk |
|---|---|
| Upload size | Fixed actual-stream byte limits, including absent/false Content-Length, cancellation and 10-second body-read deadline. Multipart envelope capped at 6 MiB + 200 KiB. |
| File validation | Existing magic bytes, pixel/side limits and file-byte cap; malformed decoders fail sanitized. PDF page limit now applies before hosted AI too. PDF loading tasks destroyed. Embedded-script PDF regression proves extraction does not execute its JavaScript. Malformed PDF parser CPU/memory behavior is not comprehensively fuzzed or process-isolated. |
| OCR availability | Queue capped at four jobs; overflow returns 429. Timer cleared on completion. Worker failures reset worker. 30-second timeout now includes worker initialization; late workers are terminated asynchronously. Regression covers startup stall and recovery. PDF parsing still needs host-level resource limits. |
| Authentication/authorization | Endpoints intentionally public and stateless. No accounts, server purchase store, SQL, user IDs or owner-scoped endpoints exist. No cross-user database authorization is claimed. Regression checks one receipt does not leak into next response. Paid hosted inference requires a key, explicitly configured model ID and per-upload consent but is not authenticated; public abuse/billing protection remains a deployment blocker. |
| Rate limits | Ignore forwarded headers by default; optional TRUST_PROXY_HEADERS=1 only behind ingress that overwrites headers. Process-local rate limiter is shared by default; distributed throttling/ingress cap required for public exposure. It is not robust DDoS protection. |
| CSRF/CORS | Reject differing Origin and cross-site browser requests before processing; no permissive CORS headers or cookie mutations. Non-browser clients can omit headers; origin checks are not authentication. |
| Prompt injection | Receipt supplied as separate untrusted file, fixed system prompt and structured tool schema. Calendar dates and dollar ranges validated; returned drafts pass shared schema. Tests reject malformed model output. Model can still transcribe adversarial content; mandatory human review remains. No tools execute model instructions or submit claims. |
| SSRF/upstream failures | Query tokens sanitized; fetch origins fixed; redirects rejected. CPSC 404 and malformed response do not become empty successful checks; transient retries bounded, permanent failures not retried. HTTPS-only official recall links. UPC evidence no longer discarded solely because a model token conflicts. Upstream HTML/protocol corruption fails closed. Whole protection lookup has a shared 25-second budget rather than allowing four batches of retries to exceed route duration. |
| Privacy | No application receipt-body logging or raw receipt disk storage. OCR language cache is not receipt storage. Purchases persist in browser localStorage, accessible to users/scripts of the same browser origin; use reset/clear site data to delete. Retention at optional hosted AI provider must be independently confirmed; consent is not a retention guarantee. |
| XSS | Backend JSON and draft strings are data; frontend must use React text nodes and safe HTTPS anchors, never HTML insertion. No visual code changed. |
| Claims/policies | Runtime ClaimGuidanceSchema enforces enums, calendar dates and HTTPS links. No automatic transactions, refund amount or guaranteed eligibility. Source pages identify contact channels; no unverified phone/email invented. Static policy scope, conditions and freshness still require confirmation. |
| Dependencies | Full and production npm audits completed successfully this pass: 0 reported vulnerabilities. Installed tree passed earlier; successful production build now verified. Advisory results are time-sensitive and do not prove absence of security flaws. Clean-install verification remains separate. |

## Verified fixes and coverage
API tests exercise malformed JSON, impossible/future dates, empty items, oversized chunked bodies, cross-origin upload rejection, throttling/Retry-After, invalid file disguises, health privacy, grounded unknown-policy claims and request isolation. Security tests cover malformed recall payloads, transient/permanent failures, fixed HTTPS destinations, redirect rejection, schema-invalid AI outputs, PDF limits/scripts and arithmetic-gated quantities. Existing suites cover receipt arithmetic, recall candidate ranking, policy deadlines, browser storage and duplicates. These are focused regressions, not exhaustive fuzz/load coverage.

## Outstanding public-exposure gates
1. Production build, full dependency audits (0 advisories) and the 37-test browser suite pass on an unrestricted host (2026-12-11). Public-production gates below remain open.
2. Authenticated or ingress-controlled hosted inference plus shared abuse controls; validate trusted proxy configuration.
3. Live CPSC and FDA connectivity and known DREO model matching now pass. Broad abbreviated-name recall remains weak; static policy eligibility still needs condition/freshness confirmation.
4. Resource-limit/load validation for OCR and PDFs, and provider retention review. Claim-sheet browser acceptance is done (37 browser tests).

Exact commands for blocked gates: BENCHMARKS.md. Never place ANTHROPIC_API_KEY in NEXT_PUBLIC variables or client code. No secrets or real user receipts used in tests.

Current pass: non-cooperative body-stream cancellation cannot indefinitely delay oversize rejection; regression added. 80 unit/API/security tests pass. No hosted model/key pair is configured, so paid-model integration and provider retention remain unverified. Browser failure is environmental, not an assertion pass.
