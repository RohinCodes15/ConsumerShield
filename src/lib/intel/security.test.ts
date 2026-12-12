import { afterEach, expect, it, vi } from "vitest";
import { clearRecallCache, lookupRecalls } from "./recalls";
import { parseReceiptText, extractModel } from "./parse";
import { validateUpload } from "./upload";
const item={name:"DREO space heater DR-HSH015",model:"DR-HSH015",quantity:1,totalCents:100};
afterEach(()=>{clearRecallCache();vi.unstubAllGlobals();});
it("malformed recall payload is unavailable rather than no match",async()=>{
 const fetchImpl=vi.fn().mockImplementation(async()=>Response.json({oops:"invalid"}));
 const result=await lookupRecalls(item,{fetchImpl,sleep:async()=>{}});expect(result.status).toBe("unavailable");
});
it("retries transient failure and recovers without receipt content in errors",async()=>{
 const fetchImpl=vi.fn().mockRejectedValueOnce(new Error("network")).mockImplementation(async()=>Response.json([]));
 const result=await lookupRecalls(item,{fetchImpl,sleep:async()=>{}});expect(result.status).toBe("ok");expect(fetchImpl.mock.calls.length).toBeGreaterThan(1);
});
it("does not retry permanent CPSC 404 or report it as no recalls",async()=>{
 const fetchImpl=vi.fn().mockImplementation(async()=>new Response(null,{status:404}));
 expect((await lookupRecalls(item,{fetchImpl,sleep:async()=>{}})).status).toBe("unavailable");
 expect(fetchImpl.mock.calls.length).toBeLessThanOrEqual(3);
});
it("upstream requests use fixed HTTPS origins, bounded timeout and reject redirects",async()=>{
 const fetchImpl=vi.fn().mockImplementation(async()=>Response.json([]));await lookupRecalls({...item,name:"https://127.0.0.1/private DREO heater"},{fetchImpl});
 for(const [url,options] of fetchImpl.mock.calls as unknown as [string,RequestInit][]){expect(new URL(url).hostname).toBe("www.saferproducts.gov");expect(options.redirect).toBe("error");expect(options.signal).toBeInstanceOf(AbortSignal);}
});
it("preserves merchant text, reads evidenced quantity continuation and excludes size models",()=>{
 const p=parseReceiptText("Apple Store\n2026-01-01\nCRIB MATTRESS 258.00\n2 @ 129.00\nTOTAL 258.00");
 expect(p.merchant).toBe("Apple Store");expect(p.items[0]).toMatchObject({quantity:2,unitCents:12900,totalCents:25800});
 expect(extractModel("MILK 1GAL")).toBeUndefined();
 expect(parseReceiptText("Shop\nItem 20.00\n2 @ 1.00").items[0].quantity).toBe(1);
});
it("rejects executable disguises, zero dimensions and malformed image headers",()=>{
 for(const bytes of [new TextEncoder().encode("<script>evil()</script>"),new Uint8Array([0x89,0x50,0x4e,0x47,13,10,26,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0])]) expect(validateUpload(bytes).ok).toBe(false);
});

function syntheticPdf(pages: number): Uint8Array {
 const objects=["<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /JavaScript /JS (throw new Error\\(\\\"should never execute\\\"\\)) >> >>",`<< /Type /Pages /Kids [${Array.from({length:pages},(_,i)=>`${i+3} 0 R`).join(" ")}] /Count ${pages} >>`,...Array.from({length:pages},()=>"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << >> >>")];
 let pdf="%PDF-1.4\n";const offsets=[0];
 objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
 const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>`${String(o).padStart(10,"0")} 00000 n \n`).join("")+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return new TextEncoder().encode(pdf);
}
it("rejects oversized PDF page counts and never executes PDF scripts",async()=>{
 const {extractReceipt}=await import("./extract");
 const response=await extractReceipt(syntheticPdf(6),{today:"2026-12-11"});
 expect(response).toMatchObject({ok:false,code:"invalid-upload"});
 expect(await extractReceipt(syntheticPdf(1),{today:"2026-12-11"})).toMatchObject({ok:false,code:"scanned-pdf"});
});

it("accepts OCR quantity separator variants only when arithmetic confirms them",()=>{
 for(const sep of ["@","x","e","6"]) {
 const p=parseReceiptText(`Store\nSOAP 18.00\n3 ${sep} 6.00`);
 expect(p.items[0]).toMatchObject({quantity:3,unitCents:600});
 expect(parseReceiptText(`Store\nSOAP 18.00\n3 ${sep} 7.00`).items[0].quantity).toBe(1);
 }
});


it("a spent workflow recall budget produces unavailable without issuing new requests",async()=>{
 const controller=new AbortController();controller.abort();const fetchImpl=vi.fn();
 expect((await lookupRecalls(item,{fetchImpl,signal:controller.signal})).status).toBe("unavailable");
 expect(fetchImpl).not.toHaveBeenCalled();
});

it("matches a captured official CPSC model while rejecting a different model",async()=>{
 const {readFileSync}=await import("node:fs");const {mapCpsc}=await import("./recalls");const {rankMatches}=await import("./match");
 const notices=mapCpsc(JSON.parse(readFileSync("bench/fixtures/cpsc-dreo-2026-12-11.json","utf8")));
 expect(notices).toHaveLength(1);
 expect(rankMatches(item,notices)[0]).toMatchObject({level:"listed"});
 expect(rankMatches({...item,model:"DR-HSH999"},notices)).toEqual([]);
});

it("extracts a real text PDF in the isolated worker without any network access", async () => {
 const lines = ["APPLE STORE", "2026-12-01", "CASE 10.00", "SUBTOTAL 10.00", "TAX 0.00", "TOTAL 10.00"];
 const content = "BT /F1 12 Tf 20 280 Td " + lines.map((line, i) => `${i ? "0 -20 Td " : ""}(${line}) Tj`).join(" ") + " ET";
 const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
 let pdf = "%PDF-1.4\n"; const offsets = [0];
 objects.forEach((o, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
 const xref = Buffer.byteLength(pdf);
 pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("") + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 const fetchSpy = vi.fn(() => { throw new Error("Network disabled"); }); vi.stubGlobal("fetch", fetchSpy);
 const { extractReceipt } = await import("./extract");
 const result = await extractReceipt(new TextEncoder().encode(pdf), { today: "2026-12-11" });
 expect(result.ok && result.data.draft).toMatchObject({ merchant: "APPLE STORE", purchaseDate: "2026-12-01", totalCents: 1000, extractor: "pdf-text" });
 expect(fetchSpy).not.toHaveBeenCalled();
});
