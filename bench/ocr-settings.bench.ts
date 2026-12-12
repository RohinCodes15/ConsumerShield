import { it } from "vitest";
import { createWorker } from "tesseract.js";
import path from "node:path";
import { writeFileSync, readFileSync } from "node:fs";
it("compares segmentation on synthetic receipts", async()=>{
 const worker=await createWorker("eng",1,{langPath:path.join(process.cwd(),"node_modules/@tesseract.js-data/eng/4.0.0_best_int"),cachePath:"/tmp/consumershield-tess"});
 const rows=[];
 try{for(const mode of ["6","11"]){await worker.setParameters({tessedit_pageseg_mode:mode as never});for(const id of ["r03-soft-blur","r06-heavy-blur","r12-heavy-blur","r18-heavy-blur","r24-heavy-blur"]){const {data}=await worker.recognize(readFileSync(`bench/receipts/${id}.png`));rows.push({id,mode,text:data.text,confidence:data.confidence});}}}finally{await worker.terminate();}
 writeFileSync("bench/ocr-settings.json",JSON.stringify(rows,null,2));
});
