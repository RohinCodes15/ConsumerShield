# Deployment preparation
Selected target: single Node.js host for hackathon evaluation; distributed/serverless operation has unverified OCR and rate-limit behavior. No deployment authorized or performed.

Commands from web/: `npm ci --legacy-peer-deps`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm start -- -p 3000`. Pin the Node version after validating the installed dependency engines. Use HTTPS reverse proxy with body-size cap and trusted forwarded headers. Probe /api/health for liveness; independently probe CPSC/FDA for readiness. Keep credentials in host secret storage, never NEXT_PUBLIC variables. No database migrations apply.

Optional ANTHROPIC_API_KEY is server-only and used only after per-upload consent. Validate configured vision model access before enabling hosted extraction. Local OCR must be exercised on selected host.

Current gates (2026-12-11): typecheck, lint (0 errors), 80 unit tests, 7 benchmark tests, 37 browser tests, production build and npm audit (0 vulnerabilities) pass on the developer laptop. Copy the traineddata with `outputFileTracingIncludes` (configured in next.config.ts) and test OCR on the real host. No rollback artifact yet; retain previous validated build and lockfile and restore them together. No claims of production readiness.

Hosted extraction additionally requires ANTHROPIC_RECEIPT_MODEL set to an exact model ID available to your account. Capabilities reports hosted availability only when both model and key are configured; provider access still needs a consented smoke test. See BENCHMARKS.md for exact commands for every blocked gate.

## Controlled hackathon deployment (2026-12-11)

### Branches (do not merge or force-push)
- `origin/main`: separate history. Static simulated demo, app lives in `web/`, deployed at https://consumershield-omega.vercel.app. Its Vercel project root is `web`. Leave it untouched.
- `origin/consumershield-final`: full receipt intelligence. The app is at the repo root (`package.json` at top level). Do not repoint the existing Vercel project at this branch: its root-directory setting would not match.

### Vercel suitability
- Size is fine: the `/api/extract` trace is about 54 MB (limit 250 MB) and `outputFileTracingIncludes` ships the OCR data.
- Not proven: OCR cold start, memory and the 60 s limit on a real Vercel function. Test with a preview deploy before relying on it.
- Unsuitable for paid hosted AI: the rate limiter and the daily cap (`hostedai.ts`) live in process memory, so each serverless instance has its own counters. Keep `HOSTED_AI_ENABLED` unset on Vercel.
- If a preview deploy works, use a NEW Vercel project from `consumershield-final` with Root Directory `.`. `.npmrc` sets `legacy-peer-deps=true`.

### Recommended host for the full pipeline
One long-lived Node process (counters hold, OCR worker stays warm). Free option: a Render web service (Node, free plan sleeps when idle, so open it before judging). Build `npm ci && npm run build`, start `npm start`, Node 22 or newer. Or run `npm run build && npm start -- -p 3000` on a laptop behind a tunnel. Judges need no AI credentials.

### Enabling hosted Claude (operator only, never commit values)
Set in the host's secret/environment settings, not in git:
1. `ANTHROPIC_API_KEY` = a key from console.anthropic.com. In the console set a monthly spend limit first.
2. `ANTHROPIC_RECEIPT_MODEL` = an exact model ID your account can use with image and PDF input (check the console model list).
3. `HOSTED_AI_ENABLED=1`. Without this the key is ignored and the page shows no hosted option.
4. `HOSTED_AI_DAILY_LIMIT` = max hosted extractions per UTC day (default 25).
5. `TRUST_PROXY_HEADERS=1` only if the host overwrites `x-forwarded-for`; otherwise all visitors share one rate-limit bucket.
Each upload still needs the user's consent tick. When the daily cap is spent, uploads fall back to local OCR. For a judges-only window, set `HOSTED_AI_ENABLED=1` only for that window, then remove it.
