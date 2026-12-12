# Frontend handoff

## Final release audit

The integrated production build and HTTP upload, edit, live protection and claim flow passed. Drag-and-drop, pasted files, image previews, animation and reduced motion, required review, expandable claims, and axe checks for active scanning, review and results are in tests/e2e/scanner.spec.ts. Chromium failed during macOS Mach port registration. Browser assertions remain unverified.

## Local scanner integration

Local branch `integration/scanner-api-free` combines scanner 10f1583 with backend checkpoint 1ee1e9d. ScannerFlow owns upload, review, protection and saving. The old UploadFlow has no callers and was removed. Extraction takes only a file. Review preserves editable barcode fields. Claims use a receipt line index to separate equal names.

Lint and typecheck passed. All 129 tests passed in isolation after one OCR test timed out during concurrent runs. The 24 synthetic multipart workflows passed with real OCR, simulated corrections and empty recall fixtures. Median 480 ms, p90 4881 ms, maximum 14377 ms. A separate regression checks captured CPSC evidence and per-line claims. Live services were not reassessed here.

Browser acceptance remains open. Chromium could not register its macOS Mach port. The suite reported 33 launch failures and three cases that did not run. Verify checkbox enforcement, card expansion, animations and dashboard reload on an unrestricted host before judging.

Existing styles, animations and component design are preserved. Claude's adaptive local OCR and name repair remain. Hosted model controls and capabilities were removed by Claude; no API keys or paid services are required.

## Integration changes

- Extraction accepts multipart `file` and returns a mandatory-review draft. Shared 45-second extraction deadline, bounded queue/admission, PDF worker budget and smaller image/PDF limits return standard errors. Busy responses include Retry-After.
- Protection emits item-specific `returns` alongside recall and warranty. Existing ReturnBlock is reused inside each item card. No layout system or visual styling was redesigned.
- Aggregate returns become unknown if restricted items are present; normal items still receive their own return estimates. Claim guidance and dashboard snapshots carry item-specific deadlines and restrictions.
- CPSC exact identifiers may be listed; OCR-confusable models and all FDA matches remain possible. Existing recall copy now says identifier rather than model when a barcode is the evidence. Serial/lot/unit verification remains required.
- Warranty matching requires manufacturer and category, with accessories/consumables unknown. Merchant matching no longer mistakes Apple Market for Apple.

API_CONTRACTS.md and TypeScript types are authoritative. Keep review, correction preservation, explicit outages, labelled sample data, notChecked and no-safe-result language. Copy/edit claim drafts only; never submit automatically. Purchases persist in localStorage and require user deletion/reset/clear-site-data for removal.
