# ConsumerShield

**Every receipt, working for you.**

Scan any receipt (groceries, the dentist, gas, dinner, parking, bills) and ConsumerShield puts it to work:

| Feature | What it does |
| --- | --- |
| **Safety recalls** | Checks every product and food item against the live CPSC and FDA recall databases, and re-checks saved receipts each day. Food is checked against FDA food recalls only. |
| **Next-trip planner** | Learns how often you buy each item and builds your shopping list before you run out. It flags when another store charged less. |
| **Usual orders & habits** | How often you go to each place, what you usually order there, and when you're likely back. Bills show when the next one is due. |
| **Appointments** | Works out when your next dental cleaning or eye exam is due from past medical receipts. |
| **Spending** | Totals by month, category and place. |
| **Taxes & claims** | Tracks medical and dental bills until insurance, an HSA or an FSA pays you back. Exports a CSV for tax time. |
| **Gas** | Fill-up frequency, usual cost and price per gallon. |
| **Return windows** | A heads-up before the last day to take something back. |

Why recalls matter: in recalls studied by the U.S. Consumer Product Safety Commission, on average only **33%** of recalled products sold to consumers were returned or repaired. When a recall goes out only as a press release, just **6%** of consumers respond ([CPSC 2016](https://www.cpsc.gov/s3fs-public/February_2016_Report_to_Congress_Pursuant_to_Section_104d_Recall_Notification_Effectiveness-FINAL.pdf), [CPSC 2018](https://www.cpsc.gov/s3fs-public/Recall_Effectiveness_Workshop_Report-2018.pdf)).

Built for the Creators AI Winter Challenge. **Live: https://consumershield-omega.vercel.app**

## How scanning works

1. **Read on your device.** Text recognition (Tesseract, a neural-network OCR engine) runs in the browser, so the photo is never uploaded.
2. **Card details ignored.** Any line with a card number, a masked number (`****1234`, including how the reader misreads those stars), or payment words like VISA, AUTH or APPROVED is dropped before anything is shown or saved.
3. **Sorted automatically.** Each receipt is filed as groceries, shopping, dining, gas, medical, insurance, travel or bills. Dental bills pick up procedure names, what insurance paid and what you paid. Gas receipts pick up gallons and price per gallon.
4. **Review.** Fix any name, price, date or category before saving. Saved receipts can be opened, edited or deleted any time under **My receipts**.

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

Try the **Grocery**, **Dental** or **Gas** sample receipts, or click **Load example receipts** to fill the app with three months of made-up history. The examples are labeled and can be removed in one click. The grocery sample and the examples include products that really are recalled: a DREO space heater (CPSC, October 2026) and organic blueberries (FDA, November 2026).

## Code

```
web/src/
  app/            home (/) and My receipts: Overview, Receipts, Plan, Spending, Taxes & claims (/app/...)
  components/     Scanner, ReceiptForm, ReceiptSheet (view/edit), ClaimSheet, RecallCard, AppNav
  lib/
    ocr.ts          reads the photo in the browser (image cleanup + Tesseract)
    receipt.ts      turns text into store, date, items, totals, fuel and insurance; removes card and payment lines
    categories.ts   sorts receipts into categories, and decides which features apply
    insights.ts     restock predictions, store habits, checkups, gas, monthly and category totals
    examples.ts     the labeled example history
    csv.ts          spreadsheet export
    watch.ts        daily recall re-checks; recallQueue.ts keeps lookups polite
    recalls.ts      looks items up in the CPSC and FDA recall APIs
    alerts.ts       what needs attention: recalls, returns, restocks, checkups, claims
    claim.ts        drafts the message to the store
    store.ts        saves receipts in this browser (localStorage)
web/scripts/copy-ocr.mjs       copies the OCR engine into public/ocr so the site serves it itself
web/scripts/make-samples.mjs   renders the sample receipts in scripts/samples/ to public/samples/
```

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests: receipt parsing, card removal, recall matching, alerts, storage |
| `npm run test:e2e` | Browser tests in Chrome, Firefox, Safari, Android and iPhone sizes, including a tilted, noisy phone photo |
| `npm run lint` / `npm run typecheck` | Code checks |

## Limits

- Recognition is best on flat, well-lit photos. Faded or crumpled receipts may need fixes on the review screen.
- Receipts often abbreviate names ("GV ORG BLUBRY"). Clearer names give better recall matches.
- Recalls cover the U.S. (CPSC and FDA) only. Cars (NHTSA) and medicines aren't included yet.
- Receipts are saved in one browser only. There are no accounts, sync or push notifications.
- Patterns need history: restock predictions need an item on at least two receipts.
- Tax and HSA/FSA rules vary. The app tracks and exports; it doesn't give tax advice.
- ConsumerShield never contacts a store for you and isn't affiliated with the CPSC or FDA.
