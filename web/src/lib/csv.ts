import { CATEGORIES } from "./categories";
import { spent, type Purchase } from "./purchases";

const cell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per receipt, ready for a spreadsheet, a tax preparer or an HSA/FSA claim. */
export function toCsv(purchases: Purchase[]): string {
  const head = ["Date", "Store", "Category", "Total", "Items", "Insurance paid", "Reimbursement status", "Reimbursement amount", "Note"];
  const rows = purchases.map((p) => [
    p.purchasedOn, p.merchant, CATEGORIES[p.category].label, spent(p).toFixed(2),
    p.items.map((i) => i.name).join("; "), p.insurancePaid?.toFixed(2), p.reimbursement?.status,
    p.reimbursement?.amount?.toFixed(2), p.note,
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
