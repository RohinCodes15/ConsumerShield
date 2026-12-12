import { expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { rankMatches } from "../src/lib/intel/match";
import { claimGuidance, ClaimGuidanceSchema } from "../src/lib/intel/claims";
import { evaluateReturn, evaluateWarranty } from "../src/lib/intel/policy";
import type { RecallNotice } from "../src/lib/intel/notice";
it("measures controlled recall and claim grounding on explicitly synthetic evidence",()=>{
 const notice:RecallNotice={source:"cpsc",id:"synthetic-only",title:"Synthetic Acme space heater recall",url:"https://www.cpsc.gov/Recalls",publishedOn:"2026-01-01",hazard:"Synthetic test hazard",remedy:"Synthetic test remedy: contact support to verify",productNames:["Acme space heater AX-1234"],firms:["Acme"],text:"Acme space heater AX-1234",upcs:["123456789012"],codeInfo:null};
 const cases=[
 {name:"Acme space heater",model:"AX-1234",positive:true},
 {name:"Acme heater",upc:"123456789012",positive:true},
 {name:"Acme space heater",positive:true},
 {name:"Acme space heater",model:"AX-9999",positive:false},
 {name:"Generic notebook",positive:false},
 {name:"Unrelated kettle",model:"KT-4444",positive:false},
 ];
 let tp=0,fp=0,fn=0,tn=0,grounded=0;
 for(const c of cases){const matches=rankMatches(c,[notice]);const found=matches.length>0;if(c.positive){if(found)tp++;else fn++;}else{if(found)fp++;else tn++;}
 const returns=evaluateReturn({merchant:"Synthetic Store",purchaseDate:"2026-01-01",itemNames:[c.name],printedReturnDays:null},"2026-12-11");
 const claims=claimGuidance({merchant:"Synthetic Store",purchaseDate:"2026-01-01",generatedOn:"2026-12-11",returns,items:[{name:c.name,recall:{status:"ok",matches,checked:["synthetic"],partial:false},warranty:evaluateWarranty({itemName:c.name,purchaseDate:"2026-01-01"},"2026-12-11")}],notChecked:0});
 expect(claims.every(claim=>ClaimGuidanceSchema.safeParse(claim).success)).toBe(true);
 if(claims.every(claim=>claim.sources.every(url=>url===notice.url)&&claim.eligibility!==undefined))grounded++;
 }
 const summary={mode:"six synthetic fixture cases; not live-source precision or population accuracy",cases:cases.length,tp,fp,fn,tn,precision:tp/Math.max(1,tp+fp),recall:tp/Math.max(1,tp+fn),claimContractAndSourceGroundingCases:grounded};
 expect(tp+fp+fn+tn).toBe(cases.length);expect(grounded).toBe(cases.length);
 writeFileSync("bench/results-grounding.json",JSON.stringify(summary,null,2));console.log(summary);
});
