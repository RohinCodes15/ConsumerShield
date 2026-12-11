# Deployment preparation
Selected target: single Node.js host for hackathon evaluation; distributed/serverless operation has unverified OCR and rate-limit behavior. No deployment authorized or performed.

Commands from web/: `npm ci --legacy-peer-deps`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm start -- -p 3000`. Pin the Node version after validating the installed dependency engines. Use HTTPS reverse proxy with body-size cap and trusted forwarded headers. Probe /api/health for liveness; independently probe CPSC/FDA for readiness. Keep credentials in host secret storage, never NEXT_PUBLIC variables. No database migrations apply.

Optional ANTHROPIC_API_KEY is server-only and used only after per-upload consent. Validate configured vision model access before enabling hosted extraction. Local OCR must be exercised on selected host.

Current gates: typecheck, lint, 60 unit tests, production build and 26 browser tests pass on the developer laptop (2026-12-11). The live recall benchmark is blocked at the moment by CPSC answering with HTTP 403. npm audit was not rerun. Copy the traineddata with `outputFileTracingIncludes` (configured in next.config.ts) and test OCR on the real host. No rollback artifact yet; retain previous validated build and lockfile and restore them together. No claims of production readiness.

Hosted extraction additionally requires ANTHROPIC_RECEIPT_MODEL set to an exact model ID available to your account. Capabilities reports hosted availability only when both model and key are configured; provider access still needs a consented smoke test. See BENCHMARKS.md for exact commands for every blocked gate.
