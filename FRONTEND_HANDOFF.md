# Frontend handoff

No visual components, styles, branding, animations or UI libraries changed. One integration-only type change: client.ts checkProtection now returns ApiResult<ProtectionResponse>, exposing claims rather than silently dropping their type.

## Contracts
- POST /api/extract multipart file, optional consent=vision → `{ok:true,data:{draft:ReceiptDraft}}`. Explicit review required for every auto-extracted field. New issue code review-required (info) is distinct from detected arithmetic/OCR errors.
- POST /api/protect `{receipt:VerifiedReceipt}` → `{ok:true,data:ProtectionResponse}`. Existing merchant, purchaseDate, returns, items, notChecked, generatedOn plus required claims array. Authority: src/lib/intel/claims.ts ClaimGuidanceSchema/ProtectionResponse.
- Claim: kind return|warranty|recall; item string|null; eligibility possible|missing-information|expired; deadline ISO calendar day|null; sources HTTPS URL[]; documents string[]; steps string[]; draft string. No confirmed eligibility or guaranteed payout.
- GET /api/health is process liveness, not upstream readiness. /api/capabilities only reports configured hosted extraction availability (both key and model required, not a provider health probe).

## Current integration and acceptance requirements
1. Current ClaimSheet uses GuidedClaim for receipt-scan purchases, rendering eligibility, steps, deadline, sources, documents and an editable draft. Legacy saves without guidance ask for a re-scan instead of displaying demo templates. This code pre-existed this verification pass; no visual changes made.
2. Current SavedProtection includes optional claims; storage validates ClaimGuidanceSchema and UploadFlow persists per-item guidance. Three storage regressions pass, including old-save compatibility and rejection of tampered links. Browser save/reload acceptance is still pending.
3. Preserve receipt corrections across failures. Loading must prevent duplicate requests; show 429/Retry-After or busy message with retry, 413 size guidance, 422 correction/reupload, 504 retry, network unavailable and partial recall outcomes separately. No-match is not proof of safety.
4. Future dates and impossible dates rejected; user must explicitly verify names, identifiers, dates and quantities before checking/saving. Automatic arithmetic success is not verification.
5. Show notChecked when more than 12 items; policy eligibility is estimated, including source-backed rules. Recall listed still requires serial/lot/unit verification.
6. Display synthetic demo versus live upload/official lookup distinctly. Copying/editing draft only; do not submit, email or transact automatically. Use text nodes, never untrusted HTML.

## Browser acceptance (2026-12-11)
`npx playwright test`: 37 passed. Covers real multipart upload through review, live protection, save and reload for three receipts the older tests never used, claim guidance in the dialog, upstream outage with no false safety result, hosted AI never called without consent, labelled sample demo working with every API blocked, 390px layout, reduced motion and axe checks. Corrections are preserved after a failed protection check.

Changed this pass: ScanDemo shows one muted line when hosted Claude reading is not configured on the server. No other visual change. Remaining: no human-timed run, no real phone photo test (only synthetic receipts), hosted extraction untested without a provider key and model.
