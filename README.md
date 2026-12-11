# ConsumerShield

Upload a receipt. ConsumerShield reads it, checks official recall databases and store policies, and tells you what to do before a return window closes or a recall goes unnoticed. Built for the Creators AI Winter Challenge.

**Demo path (about 30 seconds):** Upload receipt, review what was read, check protection, save, open the claim guidance. A labelled sample receipt runs the same story without uploading anything.

## What it does
- **Reads receipts** from JPG, PNG or PDF with local OCR (Tesseract) or the PDF text layer. Optional Claude vision is off unless the server has a key and the user ticks a per-upload consent box.
- **Shows every field for review.** Merchant, date, items and totals are editable, with confidence flags and arithmetic checks. Nothing is matched until the user confirms.
- **Checks official sources.** CPSC and FDA recall lookups, plus source-backed return and warranty estimates. A recall marked "listed" needs a model or barcode match. No match is never called safe.
- **Guides the claim.** Next steps, documents to gather, deadline, official links and an editable draft message. Eligibility is labelled possible, missing information or expired. Nothing is guaranteed or sent automatically.
- **Dashboard** of saved purchases with ranked alerts, stored only in the browser.

Failures are shown as failures. If extraction or lookup fails, the app says so and keeps the user's corrections. It never substitutes sample data.

## Run it
Requires Node 20 or newer and network access (CPSC and FDA).
```sh
npm ci --legacy-peer-deps
npm run dev          # http://localhost:3000
```
Production: `npm run build && npm start -- -p 3000`.

Optional hosted extraction, server-side only (copy `.env.example` to `.env.local`):
```
ANTHROPIC_API_KEY=...
ANTHROPIC_RECEIPT_MODEL=<exact model id enabled for your account>
```
Set both, restart the server, then check `curl localhost:3000/api/capabilities`. It must return `{"vision":true}`. The consent checkbox then appears on the upload panel and the file goes to Anthropic only when ticked. Use an exact model ID your account can call with images and PDFs. If a hosted read fails the user sees an error, never a silent switch to OCR. Without both variables, the page says Claude reading is not set up and uploads use local OCR.

## Architecture
Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Zod.
- `src/app/api/extract`: upload to draft receipt. `src/app/api/protect`: verified receipt to recalls, return and warranty estimates, claim guidance. Both are stateless, size-capped, same-origin only and rate limited. Receipt content is never logged or stored server-side.
- `src/lib/intel/`: OCR, parsing, validation, recall matching, policy rules, claim guidance. Types in `schema.ts` and `claims.ts` are authoritative.
- `src/components/scan/`: upload, review and results. `src/components/dashboard/`: dashboard and claim dialog.

## Tests and measured results (2026-12-11)
| Check | Result |
|---|---|
| Unit, API, security (`npm test`) | 80 passed |
| Browser (`npm run test:e2e`) | 37 passed, includes axe accessibility, reduced motion, 390px mobile, outage and consent cases |
| Benchmarks (`npm run bench`) | 7 passed, includes live CPSC/FDA |
| Typecheck, lint, production build | clean |
| `npm audit` | 0 vulnerabilities |

Extraction on 24 synthetic receipts: merchant 100%, date 79.2%, total 83.3%, fully correct 70.8% (17 of 24). Clean, rotated and low-contrast images are all fully correct. Heavy blur fails 4 of 4, so review is mandatory. Live recall lookup on 40 notice-derived cases: full-name recall@3 97.5%, abbreviated-name 35%. Details and method: `BENCHMARKS.md`.

## Data sources
CPSC SaferProducts recall API and openFDA food enforcement API, queried live. Store return rules in `src/lib/intel/policy-data.ts`, each with a source link. See `DATA_SOURCES.md`.

## Known limitations
- Receipts tested are synthetic. No real phone photos, no human-timed run.
- Blurry photos are not reliably readable. The user must correct them.
- Abbreviated product names on receipts often miss recalls. A clean result is not proof of safety.
- Return and warranty dates are estimates from encoded store rules, not legal advice.
- Rate limiting is in process memory. A public deployment needs ingress limits, billing controls and PDF resource testing. See `SECURITY_AUDIT.md`.
- Hosted Claude extraction is untested without a provider key and model.
- Purchases live in browser localStorage only. No accounts or database.

More: `API_CONTRACTS.md`, `DEPLOYMENT.md`, `FRONTEND_HANDOFF.md`, `HANDOFF.md`.
