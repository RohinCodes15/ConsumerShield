# Frontend handoff

Existing styles, animations and component design are preserved. Claude's adaptive local OCR and name repair remain. Hosted model controls and capabilities were removed by Claude; no API keys or paid services are required.

## Integration changes

- Extraction accepts multipart `file` and returns a mandatory-review draft. Shared 45-second extraction deadline, bounded queue/admission, PDF worker budget and smaller image/PDF limits return standard errors. Busy responses include Retry-After.
- Protection emits item-specific `returns` alongside recall and warranty. Existing ReturnBlock is reused inside each item card. No layout system or visual styling was redesigned.
- Aggregate returns become unknown if restricted items are present; normal items still receive their own return estimates. Claim guidance and dashboard snapshots carry item-specific deadlines and restrictions.
- CPSC exact identifiers may be listed; OCR-confusable models and all FDA matches remain possible. Existing recall copy now says identifier rather than model when a barcode is the evidence. Serial/lot/unit verification remains required.
- Warranty matching requires manufacturer and category, with accessories/consumables unknown. Merchant matching no longer mistakes Apple Market for Apple.

API_CONTRACTS.md and TypeScript types are authoritative. Keep review, correction preservation, explicit outages, labelled sample data, notChecked and no-safe-result language. Copy/edit claim drafts only; never submit automatically. Purchases persist in localStorage and require user deletion/reset/clear-site-data for removal.

## Acceptance

Current browser command was attempted but the configured web server could not build: Turbopack's CSS-loader process cannot bind a port in this sandbox. Zero browser assertions executed. Earlier 37-test laptop results apply to the earlier revision only; the API-free suite currently collects 36 cases. Full unrestricted-host acceptance remains required: real upload, review, live lookup, save/reload, per-item claim dialog, failures, 390px layout, reduced motion and accessibility.

All extraction benchmarks are synthetic; no real phone-photo or human-timed review validation has been performed. See BENCHMARKS.md for exact final gate results.
