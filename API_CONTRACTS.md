# API contracts

Responses are `{ok:true,data}` or `{ok:false,code,message}`, with `cache-control:no-store`. Authoritative types: `src/lib/intel/schema.ts`, `protect.ts`, `claims.ts`. No authentication, database, paid inference, hosted-model option or API key exists in this pipeline.

| Code | HTTP | Meaning |
|---|---|---|
| invalid-upload, bad-request | 400 | Empty/unreadable upload, invalid JSON or receipt |
| too-large | 413 | Image over 6 MiB, PDF over 2 MiB, image over 6000 px per side/12 MP, or oversized body |
| unsupported-type | 415 | Signature is not JPG, PNG or PDF |
| scanned-pdf, extraction-failed | 422 | PDF without text, unreadable data or invalid parser output |
| rate-limited | 429 | Retry-After supplied; request or processing admission limit reached |
| internal | 500 | Unexpected protection failure |
| timeout | 504 | Shared extraction, recognition or PDF deadline exceeded |

## POST /api/extract

Multipart `file` only. Extra consent fields grant no hosted capability. Local OCR or PDF text returns `{draft:ReceiptDraft}`. Extractor is `local-ocr`, `pdf-text` or `manual`. Every automatic draft carries a review-required notice distinct from detected errors.

Ten requests/minute per process-local client key; safe default is one shared key. Body read cap is 6 MiB + 200 KiB with a ten-second read deadline. After validation, extraction has a 45-second shared deadline covering OCR queue wait, preprocessing and recognition; two extractions maximum. Recognition has its own 30-second cap. PDF admission is one job, with ten-second wall time, five pages, 96 MiB old-generation heap and 100,000 output characters. Worker heap is not a total native-memory sandbox.

## POST /api/protect

JSON `{receipt:VerifiedReceipt}`. Merchant, nonfuture calendar date and at least one item required. Thirty requests/minute. Checks at most twelve items; `notChecked` exposes the rest. Official lookups share a 25-second budget.

Returns `ProtectionResponse`: merchant, purchaseDate, generatedOn, aggregate `returns`, `items`, notChecked and `claims`. Each generated item includes name, recall, warranty and its own `returns`. The optional TypeScript field preserves compatibility with legacy fixture/saved responses. Aggregate returns remain unknown for mixed receipts containing restrictions; applicable items retain their own estimate.

Claim fields: kind return|warranty|recall; item string|null; eligibility possible|missing-information|expired; deadline ISO date|null; sources HTTPS URLs; documents, steps and editable draft. Return claims are item-scoped. Unknown eligibility stays missing-information even when an official source is available. Saved purchases preserve each item's result and claims.

Recall: exact complete barcode tokens or exact case/punctuation-normalized models with supporting brand/name evidence can yield CPSC `listed`. OCR-confusable identifiers remain `possible`, not exact. FDA matches always remain `possible`, including barcode matches, because lot/date restrictions are unresolved. Names alone never produce `listed`; listed never means an affected unit is confirmed. Retrieval prioritizes model/barcode queries within three CPSC queries; an explicit barcode also queries FDA code_info even without a food-like name.

Return/warranty status remains estimated, unknown or expired. Manufacturer identity and product category are required for warranties; accessories and consumables are excluded conservatively. Store aliases must match explicitly (optional numeric store suffix), not arbitrary embedded merchant words.

## GET /api/health

Process liveness only; no receipt content or upstream readiness claim. `/api/capabilities` was removed with hosted extraction.

## Trust boundaries

Runtime schema validation, actual streamed-body limits, cross-origin browser rejection and fixed official upstream origins remain. Trusted proxy headers are ignored unless explicitly configured behind verified ingress. Origin checks are not authentication. No match is never proof of safety; upstream failure remains unavailable.
