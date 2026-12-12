# Data sources

| Source | Used for | Access | Terms |
|---|---|---|---|
| CPSC Recalls API, `https://www.saferproducts.gov/RestWebServices/Recall` | Consumer product recall notices | Public, no key | Terms not independently reviewed. Responds with HTTP 403 HTML to bursts of requests. |
| openFDA food enforcement, `https://api.fda.gov/food/enforcement.json` | Food recall candidates, for food-like items or explicit barcodes | Public, no key | CC0 per openFDA. Records are lot-based, so FDA matches always remain "possible", even when a barcode matches. |
| Apple return policy, `https://www.apple.com/shop/help/returns_refund` | 14-day window and 2026 holiday extension | Read by hand on 2026-12-11 | Quote and retrieval date stored in `src/lib/intel/policy-data.ts` |
| Manufacturer warranty pages: iRobot, Keurig (read by hand), Instant Pot, Nintendo (read once by a research agent only) | 12-month warranty rules | Same file | Each entry has URL, quote, retrieval date and a note on how it was verified |

## Policy coverage and gaps

The rule set is deliberately tiny: one retailer and four manufacturers. Target, Walmart, Best Buy, Costco, Home Depot and Lowe's policy pages could not be read (403, 404 or 503 to automated fetches), so those stores return "unknown" rather than a guess. Policy results are labelled "estimate" even when a rule matches, because the product, sales channel and condition exceptions are not known from a receipt.

## Libraries and licences

tesseract.js (Apache-2.0), `@tesseract.js-data/eng` (labelled MIT in its package), unpdf (MIT), zod (MIT).

## Never claimed

No product catalogue, universal warranty database or complete recall coverage exists here. A recall search with no match means only that these two sources returned nothing similar.

Identifier search improves candidate retrieval, not affected-unit confirmation. Exact barcode token matching excludes substrings; OCR-confusable models remain possible. Warranty and return rules are scoped conservatively to categories and item-specific restrictions. Source provenance above is historical; current live connectivity and policy freshness were not reverified in the restricted sandbox.
