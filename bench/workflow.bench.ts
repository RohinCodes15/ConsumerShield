import { expect, it, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { POST as extract } from "../src/app/api/extract/route";
import { POST as protect } from "../src/app/api/protect/route";
import { VerifiedReceiptSchema } from "../src/lib/intel/schema";
import { resetRateLimits } from "../src/lib/intel/ratelimit";
import { clearRecallCache } from "../src/lib/intel/recalls";

it("benchmarks real upload/OCR to verified receipt to claim with isolated empty upstream fixtures",async()=>{
 const labels=JSON.parse(readFileSync("bench/receipts/labels.json","utf8"));
 const rows=[];
 vi.stubGlobal("fetch",vi.fn(async (url: string|URL|Request)=>Response.json(String(url).includes("api.fda.gov")?{results:[]}:[])));
 try {for(const l of labels){
 resetRateLimits();clearRecallCache();const t=performance.now();
 const form=new FormData();form.append("file",new Blob([readFileSync(`bench/receipts/${l.id}.png`)]),"synthetic.png");
 const extracted=await extract(new Request("http://localhost/api/extract",{method:"POST",body:form}));
 expect(extracted.status).toBe(200);const {data}=await extracted.json();const extractionMs=performance.now()-t;
 // Explicit simulated user correction from labeled truth, never an automatic backend correction.
 const receipt=VerifiedReceiptSchema.parse({...data.draft,merchant:l.merchant,purchaseDate:l.date,items:l.items.map((i:{name:string;quantity:number;totalCents:number;model:string|null})=>({name:i.name,quantity:i.quantity,totalCents:i.totalCents,...(i.model?{model:i.model}:{})})),subtotalCents:l.subtotalCents,taxCents:l.taxCents,discountCents:l.discountCents,totalCents:l.totalCents,printedReturnDays:l.printedReturnDays});
 const response=await protect(new Request("http://localhost/api/protect",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({receipt})}));
 expect(response.status).toBe(200);const result=await response.json();
 expect(result.data.claims.length).toBeGreaterThanOrEqual(1+l.items.length);
 expect(result.data.claims.every((c:{eligibility:string})=>["possible","expired","missing-information"].includes(c.eligibility))).toBe(true);
 rows.push({id:l.id,extractionMs:Math.round(extractionMs),totalMs:Math.round(performance.now()-t),claims:result.data.claims.length});
 }}finally{vi.unstubAllGlobals();resetRateLimits();clearRecallCache();}
 const times=rows.map(r=>r.totalMs).sort((a,b)=>a-b);
 const summary={receipts:rows.length,mode:"real OCR + route handlers; user correction simulated from labels; recall upstream fixtures empty; excludes human review and network latency",medianMs:times[12],p90Ms:times[21],maxMs:times[23]};
 writeFileSync("bench/results-workflow.json",JSON.stringify({summary,rows},null,2));console.log(summary);
});
