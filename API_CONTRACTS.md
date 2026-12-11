# API contracts

Every response is `{ ok: true, data }` or `{ ok: false, code, message }` with `cache-control: no-store`. Types live in `src/lib/intel/schema.ts` and are authoritative. All endpoints are stateless; nothing is stored server-side and receipt contents are never logged.

| Code | HTTP | Meaning |
|---|---|---|
| invalid-upload, bad-request | 400 | Empty or unreadable upload, bad JSON, incomplete receipt |
| too-large | 413 | File over 6 MB, image over 8000 px or 40 MP, request body too large |
| unsupported-type | 415 | Not a JPG, PNG or PDF by file signature |
| scanned-pdf, extraction-failed | 422 | PDF with no text layer, or nothing readable |
| rate-limited | 429 | Includes `retry-after` |
| internal | 500 | Unexpected failure |
| timeout | 504 | OCR or hosted extraction ran out of time |

## POST /api/extract
Multipart form: `file` (required), `consent=vision` (optional, honoured only when `ANTHROPIC_API_KEY` is set and the user ticked the consent box). Limit: 10 requests per minute per client address. Returns `{ draft: ReceiptDraft }` with per-field confidence, issues (arithmetic, missing fields, ambiguous dates, low OCR confidence) and the extractor used (`local-ocr`, `pdf-text`, `claude-vision`). The draft is never trusted: the client shows it for review first.

## POST /api/protect
JSON `{ receipt: VerifiedReceipt }` (merchant, date and at least one item required, up to 12 items checked). Limit: 30 per minute. Returns `ProtectionResult`: one return-window result, and per item a recall lookup (`ok` with up to 3 ranked matches marked `listed` or `possible`, `unavailable`, or `skipped`) and a warranty result. Also includes `claims` (evidence-based guidance templates from `claims.ts`), which the current UI does not render. Statuses: `verified`, `estimated`, `unknown`, `expired`. The code currently produces `estimated`, `unknown` and `expired` only.

## GET /api/capabilities
`{ vision: boolean }`. Tells the page whether to show the hosted-AI consent checkbox.

## GET /api/health
Process liveness only. Does not probe CPSC or FDA.

## Rules the contract enforces
- `listed` requires a model number or barcode found in the notice text plus brand or name support. Name-only evidence is `possible`.
- No match is never reported as safe. An upstream failure is `unavailable`, which is different from an empty result.
- Rate limiting is in process memory and trusts `x-forwarded-for`, so it is demo-grade only.

ProtectionResponse and runtime ClaimGuidanceSchema are in claims.ts; client checkProtection preserves the claims type. New extraction info issue: review-required. Protect rejects future purchase dates. POST handlers cap actual body streams and reject cross-origin browser requests; limits do not rely solely on Content-Length.
