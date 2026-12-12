import { it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { recognize } from "../src/lib/intel/ocr";
import { parseReceiptText } from "../src/lib/intel/parse";
it("records synthetic-only OCR diagnostics", async () => {
 const previous=JSON.parse(readFileSync("bench/results-extraction.json","utf8"));
 const rows=[];
 for(const row of previous.rows.filter((r:{allCorrect:boolean;merchant:boolean;date:boolean})=>!r.allCorrect||!r.merchant||!r.date)) {
 const ocr=await recognize(new Uint8Array(readFileSync(`bench/receipts/${row.id}.png`)));
 rows.push({id:row.id,...ocr,parsed:parseReceiptText(ocr.text)});
 }
 writeFileSync("bench/diagnostics.json",JSON.stringify(rows,null,2));
});
