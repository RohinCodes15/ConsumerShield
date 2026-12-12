// A few months of made-up receipts, so every feature has something to show.
// They are marked `example: true` and labelled as examples wherever they appear.

import type { Category } from "./categories";
import { addDays } from "./dates";
import type { Purchase } from "./purchases";

type Line = [name: string, price: number];

function receipt(
  id: string, merchant: string, category: Category, date: string, lines: Line[],
  extra: Partial<Purchase> = {},
): Purchase {
  const total = Math.round(lines.reduce((s, [, p]) => s + p, 0) * 100) / 100;
  return {
    id: `example-${id}`, merchant, category, purchasedOn: date, total,
    items: lines.map(([name, price], n) => ({ id: `example-${id}-${n}`, name, price })),
    returnDays: category === "shopping" ? 30 : 0,
    recalls: {}, checkedOn: null, example: true, ...extra,
  };
}

export function exampleHistory(today: string): Purchase[] {
  const ago = (d: number) => addDays(today, -d);
  const out: Purchase[] = [];

  // Weekly groceries. Milk, bananas and bread every week; eggs every two weeks; coffee every three.
  for (let week = 0; week < 12; week++) {
    const d = 6 + week * 7;
    const lines: Line[] = [["Whole Milk 1 Gal", 3.79], ["Bananas", 1.42 + (week % 3) * 0.1], ["Sourdough Bread", 4.49]];
    if (week % 2 === 0) lines.push(["Large Eggs 12ct", 3.29]);
    if (week % 3 === 0) lines.push(["Ground Coffee 12oz", 8.99]);
    if (week % 4 === 1) lines.push(["Paper Towels 6pk", 9.49]);
    out.push(receipt(`grocery-${week}`, "Northgate Market", "groceries", ago(d), lines));
  }
  // One trip elsewhere, where milk and coffee were cheaper.
  out.push(receipt("valley", "Valley Foods", "groceries", ago(19), [["Whole Milk 1 Gal", 3.29], ["Ground Coffee 12oz", 7.49]]));

  // A household purchase that really is recalled (CPSC, October 2026), so the recall check has something to find.
  out.push(receipt("heater", "Hearth Home Supply", "shopping", ago(20), [["Dreo Space Heater", 59.99], ["Extension Cord 6ft", 7.99]], { returnDays: 30 }));

  // Gas about every 9 days.
  for (let n = 0; n < 9; n++) {
    const gallons = 10.4 + (n % 3) * 0.6;
    const ppg = 3.39 + (n % 4) * 0.04;
    out.push(receipt(`gas-${n}`, "Shell", "fuel", ago(2 + n * 9), [["Regular Unleaded", Math.round(gallons * ppg * 100) / 100]], {
      fuel: { gallons: Math.round(gallons * 1000) / 1000, pricePerGallon: ppg },
    }));
  }

  // Pizza night every two weeks: the same order most times.
  for (let n = 0; n < 6; n++) {
    const lines: Line[] = [["Large Pepperoni Pizza", 18.5], ["Garlic Knots", 6.0]];
    if (n % 2 === 0) lines.push(["Caesar Salad", 8.5]);
    out.push(receipt(`pizza-${n}`, "Luigi's Pizzeria", "dining", ago(5 + n * 14), lines));
  }

  // A dental cleaning five and a half months ago. Insurance paid part; the rest can be claimed from an HSA.
  out.push(receipt("dental", "Bright Smile Dental", "medical", ago(168), [["Adult Cleaning", 120], ["Bitewing X-Rays", 65]], {
    total: 45, insurancePaid: 140, reimbursement: { status: "to-submit", amount: 45, updatedOn: ago(168) },
  }));
  out.push(receipt("pharmacy", "Corner Drug Co", "medical", ago(33), [["Prescription Copay", 15]], {
    reimbursement: { status: "submitted", amount: 15, updatedOn: ago(30) },
  }));

  // Monthly bills, tolls and parking.
  for (let n = 0; n < 3; n++) {
    out.push(receipt(`insurance-${n}`, "Acme Auto Insurance", "insurance", ago(10 + n * 30), [["Monthly Premium", 128]]));
    out.push(receipt(`power-${n}`, "Valley Electric", "utilities", ago(15 + n * 30), [["Electric Service", 84 + n * 9]]));
    out.push(receipt(`parking-${n}`, "City Center Parking", "travel", ago(8 + n * 25), [["Parking 3 Hours", 12]]));
  }
  out.push(receipt("toll", "Bay Bridge Toll", "travel", ago(26), [["Bridge Toll", 7]]));

  return out.sort((a, b) => b.purchasedOn.localeCompare(a.purchasedOn));
}
