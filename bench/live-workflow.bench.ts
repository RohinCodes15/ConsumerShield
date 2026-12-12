import { normalizeModel } from "../src/lib/intel/normalize";
import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { POST as extract } from "../src/app/api/extract/route";
import { POST as protect } from "../src/app/api/protect/route";
import { VerifiedReceiptSchema } from "../src/lib/intel/schema";
import { resetRateLimits } from "../src/lib/intel/ratelimit";
import { clearRecallCache } from "../src/lib/intel/recalls";
it("measures real OCR and live official recall to claim on one synthetic receipt",async()=>{
 resetRateLimits();clearRecallCache();
 const start=performance.now();const form=new FormData();form.append("file",new Blob([readFileSync("bench/receipts/r02-clean.png")]),"synthetic.png");
 const response=await extract(new Request("http://localhost/api/extract",{method:"POST",body:form}));expect(response.status).toBe(200);
 const draft=(await response.json()).data.draft;const receipt=VerifiedReceiptSchema.parse(draft);
 expect(receipt.items.map(i=>normalizeModel(i.model ?? ""))).toContain(normalizeModel("DR-HSH015"));
 // Explicit simulated user correction: the OCR-confused identifier must never be listed as exact.
 const { rankMatches } = await import("../src/lib/intel/match");
 const { mapCpsc } = await import("../src/lib/intel/recalls");
 const official = mapCpsc(JSON.parse(readFileSync("bench/fixtures/cpsc-dreo-2026-12-11.json", "utf8")));
 const heater = receipt.items.find(i => i.name.includes("DREO"))!;
 if (heater.model !== "DR-HSH015") expect(rankMatches(heater, official).every(m => m.level === "possible")).toBe(true);
 heater.model = "DR-HSH015"; // Synthetic fixture identity, standing in for mandatory human review.
 const extractionMs=performance.now()-start;
 const checked=await protect(new Request("http://localhost/api/protect",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({receipt})}));expect(checked.status).toBe(200);
 const result=(await checked.json()).data;
 const recalled=result.items.find((i:{name:string})=>i.name.includes("DREO"));
 expect(recalled.recall.status).toBe("ok");expect(recalled.recall.matches.some((m:{level:string})=>m.level==="listed")).toBe(true);
 expect(result.claims.some((c:{kind:string;sources:string[]})=>c.kind==="recall"&&c.sources.some(u=>u.includes("cpsc.gov")))).toBe(true);
 const summary={receipts:1,mode:"real OCR + verified schema + live official recall queries + claim guidance; simulated user correction of DREO model from synthetic fixture identity; excludes review time, HTTP transport and browser rendering",extractionMs:Math.round(extractionMs),totalMs:Math.round(performance.now()-start),recallClaims:result.claims.filter((c:{kind:string})=>c.kind==="recall").length,generatedOn:result.generatedOn};
 writeFileSync("bench/results-live-workflow.json",JSON.stringify(summary,null,2));console.log(summary);
});
