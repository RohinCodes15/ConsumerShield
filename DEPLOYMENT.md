# Deployment preparation

## Final release audit

The lockfile install and production build passed in a clean checkout on Node 26.8.1. The recommended Node 22 line still needs a clean run. Local production HTTP extraction took 722 ms cold and 272 ms warm median. Standalone peak RSS was 355.9 MiB. Render Free remains a candidate pending a production server RSS, CPU latency, concurrency and idle wake-up smoke on the host.

No deployment or service purchase is authorized. No API keys or paid services are needed by the application.

## Repository and runtime

- `origin/main` has separate history and the existing simulated Vercel demo. Do not overwrite or force-push it.
- The intended full-pipeline branch is `consumershield-final`. Its app is at repository root (`package.json` at `.`). The integrated release was assembled on `integration/scanner-api-free`. Use the explicit push ref below.
- Node >=22.12.0 is required by `package.json`; `.nvmrc` selects the Node 22 line. This verification host ran Node 26.8.1. A Node 22 clean install remains a release gate.
- Commit the lockfile, all new tests, preprocessing code and synthetic holdout fixtures together. Never include `.env.local` or real receipts.

## Simplest free candidate: Render Free web service

Use one persistent Node process. Render's documented Free limits are 512 MB RAM, 0.1 CPU, sleep after 15 idle minutes and approximately one minute to wake. Workspaces receive 750 free instance hours monthly; bandwidth/build limits also apply. Sources checked 2026-12-11: https://render.com/docs/free and https://render.com/docs/compute-plans.

These constraints make Render a candidate, not a validated reliable OCR host. Standalone profile results are in `bench/results-resource-profile.json`; they exclude Next.js overhead and do not emulate Render's CPU. Host-level cold/warm extraction, peak process memory and two concurrent uploads must pass before relying on it for judging.

Configuration after deployment authorization:

| Setting | Value |
|---|---|
| Branch | consumershield-final |
| Root directory | . |
| Service | Web service, Free, one instance |
| Build | `npm ci && npm run build` |
| Start | `npm start -- --hostname 0.0.0.0 --port "$PORT"` |
| Health | `/api/health` |
| Runtime | Node 22.12+; select a maintained Node 22 patch |
| Secrets | None required |
| Proxy headers | Keep `TRUST_PROXY_HEADERS=0` until the ingress overwrite behavior is verified |

The safe default shares the ten-upload/minute and thirty-check/minute limits across visitors. Do not enable trusted headers based on an unverified assumption. Distributed abuse control is future public-production work.

Build with development dependencies present. Google Fonts and npm must resolve at build time. Tesseract language data ships in node_modules; there is no request-time language download. Keep full node_modules available to `next start`. If using traced/standalone packaging, include unpdf as well as the configured OCR traces and smoke-test the PDF worker's module resolution.

Warm the service immediately before judging and keep a laptop production build plus labelled offline sample available. Ephemeral server disk is acceptable: uploads are not persisted and no database exists. Keep the prior validated source commit and lockfile as the rollback unit.

## Vercel

The upload contract allows 6 MiB images, while Vercel Functions accept at most 4.5 MB request payloads, including multipart overhead. Existing in-process counters also reset and multiply across instances. Vercel is not the recommended unchanged-backend target. Source: https://vercel.com/docs/functions/limitations.

## Required host acceptance

1. Clean install, build and run with no API-key environment variables.
2. Upload a clean receipt, a blurry receipt, a 12 MP image and a text PDF. Verify oversized images/PDFs return sanitized errors.
3. Run two concurrent extractions and confirm bounded memory and timeouts. RSS must stay below the host's actual memory limit with safety headroom.
4. Complete real CPSC/FDA lookup, correction, save/reload and claim guidance. Simulate upstream outage; it must never produce a safe result.
5. Measure sleeping-host wake-up separately from OCR worker cold start and human review time.
6. Run every command in BENCHMARKS.md on the final commit. Current sandbox-blocked gates are not waived.

## Explicit source push

Only after review and legitimate commit creation:

```sh
git push origin HEAD:refs/heads/consumershield-final
```

Never run a force-push or update `main`.

## Keeping a demo server alive

`next dev`, `next build` and `next start` all use `.next`. A build run while `next start` is serving rewrites that directory and the running server starts returning empty 500 replies. Serve the demo from its own copy of the built app (for example `git worktree add ../web-demo <commit>`, then `npm ci && npm run build && npx next start -p 3200` there) and do all other builds in the working checkout. Set `TRUST_PROXY_HEADERS=1` only behind a proxy you control.
