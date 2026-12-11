# ConsumerShield

**Scan a receipt. Find out if anything you bought has been recalled.**

Recalls only work if people hear about them, and most don't. In recalls studied by the U.S. Consumer Product Safety Commission, on average only **33%** of recalled products sold to consumers were returned or repaired. When a recall goes out only as a press release, just **6%** of consumers respond ([CPSC 2016](https://www.cpsc.gov/s3fs-public/February_2016_Report_to_Congress_Pursuant_to_Section_104d_Recall_Notification_Effectiveness-FINAL.pdf), [CPSC 2018](https://www.cpsc.gov/s3fs-public/Recall_Effectiveness_Workshop_Report-2018.pdf)).

A receipt is already a list of what's in your home. ConsumerShield reads it, checks every item against the official recall lists, and keeps checking.

Built for the Creators AI Winter Challenge. **Live: https://consumershield-omega.vercel.app**

## How it works

1. **Scan.** Take a photo of a receipt. Text recognition (Tesseract, a neural-network OCR engine) runs *inside your browser*, so the photo is never uploaded.
2. **Card details are ignored.** Any line with a card number, a masked number (`****1234`), or payment words like VISA, AUTH or APPROVED is dropped before anything is shown or saved.
3. **Review.** You see the store, date, items and prices, and can fix anything the reader got wrong.
4. **Check.** Each item name is looked up in the live **CPSC** (household products) and **FDA** (food) recall databases from the last two years. Only the item name is sent.
5. **Keep watching.** Saved receipts are re-checked each day you open *My receipts*. A match shows the hazard, what to do, a link to the official notice, and a ready-to-send message for the store. Return windows are tracked too.

Matches are by product name, so the app always asks you to confirm the brand, model or lot number against the official notice.

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

Click **Try a sample receipt** for a test receipt. It includes two products that really are recalled: a DREO space heater (CPSC, October 2026) and organic blueberries (FDA, November 2026).

## Code

```
web/src/
  app/            the two pages: home (/) and My receipts (/app)
  components/     Scanner (photo → review → results), Dashboard, ClaimSheet, RecallCard
  lib/
    ocr.ts          reads the photo in the browser (image cleanup + Tesseract)
    receipt.ts      turns text into store, date and items; removes card and payment lines
    recalls.ts      looks items up in the CPSC and FDA recall APIs
    alerts.ts       what needs attention: recalls first, then closing return windows
    claim.ts        drafts the message to the store
    store.ts        saves receipts in this browser (localStorage)
web/scripts/copy-ocr.mjs   copies the OCR engine into public/ocr so the site serves it itself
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
- Receipts are saved in one browser only. There are no accounts or push notifications.
- ConsumerShield never contacts a store for you and isn't affiliated with the CPSC or FDA.
