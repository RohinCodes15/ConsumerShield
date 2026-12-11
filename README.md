# ConsumerShield

**Scan a receipt. Never miss a return, warranty or refund.**

ConsumerShield keeps track of the deadlines on things you buy: return windows, warranties, possible recalls and price drops. When something needs action, it writes a short message you can send to the store.

Built for the Creators AI Winter Challenge. **Live demo: https://consumershield-omega.vercel.app**

> **This is a demo.** All receipts, stores and recall notices are made up. Receipt reading is simulated, and uploaded files are never opened. Your data stays in your browser.

## Try it

```bash
cd web
npm install
npm run dev        # open http://localhost:3000
```

1. Click **Scan a sample receipt** and watch the dates appear.
2. Click **Save to my dashboard**. Alerts are sorted by urgency.
3. Open an alert to get a ready-to-send message. Edit it, copy it, and mark it sent.

**Reset demo** on the dashboard brings back the starter data.

## How the code is organized

```
web/src/
  app/            the two pages: home (/) and dashboard (/app)
  components/     the UI pieces: scan demo, dashboard, claim dialog, header, footer
  lib/            the logic, with no UI:
    dates.ts        date math
    purchases.ts    purchase type, sample receipts, demo data
    alerts.ts       which deadlines need attention, sorted by urgency
    claim.ts        drafts the message to the store
    store.ts        saves purchases in the browser
```

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests for the logic in `lib/` |
| `npm run test:e2e` | Browser tests: scan, dashboard, claim, mobile layout, accessibility |
| `npm run lint` / `npm run typecheck` | Code style and type checks |
| `npm run build` | Production build |

Built with Next.js, React, Tailwind CSS and TypeScript.

## What's real and what's not

| Real | Simulated |
| --- | --- |
| Deadline math, alert ranking, message drafting | Reading a receipt (always shows a sample) |
| Saving and removing purchases | Recall notices (two invented ones) |
| Copying the message | Store return and warranty terms |

ConsumerShield never contacts a store for you, and no refund is guaranteed.
