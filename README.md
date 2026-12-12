# ConsumerShield

## Final release audit

A clean checkout installed from the lockfile and passed the production build, lint, typecheck and all 162 unit tests and 60 browser tests using Node 26.8.1 and npm 11.19.0. Runtime requires zero API keys. Node 22 and browser acceptance remain open. See BENCHMARKS.md for exact evidence.

Upload a receipt, review its fields, check official recall notices and source-backed policy estimates, then save claim guidance locally. Built for the Creators AI Winter Challenge.

No API keys, paid inference, accounts or database are required. Images use local Tesseract OCR with adaptive Sharp preprocessing; PDFs use their text layer. Recall checks need internet access to the public CPSC and openFDA services. The labelled sample demo also works without those services.

## What you get after a scan

Saving a scan opens your dashboard on that receipt. Each item has a protection timeline (purchase, return window, warranty), every date labelled verified, estimated, reported, expired or unknown with its official source. Recall Radar shows listed and possible recall matches with official evidence and re-checks one product at a time. "Build a claim" walks through the policy check, the evidence you need to bring, and an editable message you copy yourself. Nothing is stored except purchase facts in this browser. Receipt images, OCR text and claim drafts are never saved.

## Run

Use Node 22.12 or newer; `.nvmrc` selects Node 22. Current sandbox verification used Node 26.8.1, not Node 22.

```sh
npm ci
npm run dev
```

Production: `npm run build && npm start -- --hostname 0.0.0.0 --port 3000`.
`.npmrc` supplies the existing legacy peer dependency setting. Google Fonts are downloaded at build time; no font API key is required. This is a network dependency, not an inference service.

## Behavior and limits

- JPG/PNG up to 6 MiB, 6000 pixels per side and 12 MP. Local OCR uses the original image, then at most two preprocessing passes if checks identify problems. Review remains mandatory even when arithmetic passes.
- Text PDFs up to 2 MiB and five pages. Scanned PDFs need conversion to a JPG/PNG. PDF parsing has a separate worker, one active job, a 10-second timer, a 96 MiB old-generation heap budget and a 100,000-character output cap. Worker heap limits do not bound every native allocation.
- Extraction has a shared 45-second budget across queue wait, preprocessing and OCR. At most two extractions run concurrently; excess requests receive 429. Each OCR recognition also has a 30-second cap.
- Exact CPSC model/barcode evidence can be `listed`; ambiguous OCR model substitutions and all FDA matches remain `possible`. Neither confirms that a particular serial number or lot is affected. No match is never proof of safety.
- Return and warranty dates are estimates. Coverage is deliberately small: one retailer and four manufacturers. Manufacturer and product category must match; known accessories and consumables remain unknown. Restricted return items receive separate guidance and no invented deadline.
- Claim guidance supplies documents, official links, next steps and an editable message. It never submits claims or guarantees a refund.
- Saved purchases remain in browser localStorage. Delete purchases, reset the demo or clear site data to remove them. No raw receipt file is stored server-side.

## Verification

See `BENCHMARKS.md` for current results and blocked gates. Earlier laptop results do not validate this final revision. All extraction corpora are synthetic; no real phone-photo accuracy or human review timing is claimed.

```sh
npm run typecheck
npm run lint
npm test
npm run bench
npm run test:e2e
npm audit --json
npm audit --omit=dev --json
npm run build
node bench/profile.mjs
```

The profile measures standalone handlers, not a complete Next.js server or Render instance. No free-host capacity guarantee follows from a laptop measurement.

## Repository layout

- Repository root: the main ConsumerShield app (this README).
- `wallet/`: the earlier browser-only receipt wallet (shopping planner, spending, claims tracking), kept and runnable on its own. See `wallet/README.md`.

## Architecture and documentation

Next.js 16, React 19, TypeScript, Tailwind 4, Zod, Tesseract, Sharp and unpdf. `src/app/api/extract` produces reviewable drafts; `src/app/api/protect` evaluates verified fields. Money stays in integer cents. Backend handlers are public and stateless; process-local throttling is demo-grade.

`API_CONTRACTS.md`, `DATA_SOURCES.md`, `DEPLOYMENT.md`, `SECURITY_AUDIT.md`, `HANDOFF.md` and `FRONTEND_HANDOFF.md` describe contracts, sources, deployment limits and acceptance status.
