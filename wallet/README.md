# ConsumerShield receipt wallet

An earlier, browser-only version of ConsumerShield, kept here alongside the main app (repository root).
It reads receipts in the browser (Tesseract), drops card details, checks items against live CPSC and FDA recalls,
and adds a receipt wallet: a next-trip shopping planner, spending by month and category, and medical claim tracking with CSV export.

Live: https://consumershield-omega.vercel.app

```bash
cd wallet
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run test:e2e   # browser tests
```
