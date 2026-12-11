import { beforeEach, expect, it, vi } from "vitest";
import { POST as protect } from "../../app/api/protect/route";
import { POST as extract } from "../../app/api/extract/route";
import { GET as health } from "../../app/api/health/route";
import { buildDraft } from "./validate";
import { parseReceiptText } from "./parse";
import { boundedBody } from "./http";
import { resetRateLimits, clientKey } from "./ratelimit";
import { clearRecallCache } from "./recalls";
const receipt=()=>buildDraft({parsed:parseReceiptText("Unknown Shop\n2026-01-01\nNINJA AIR FRYER AF101 99.99\nSUBTOTAL 99.99\nTAX 0.00\nTOTAL 99.99"),extractor:"manual",today:"2026-12-11"});
const req=(body:unknown,headers:Record<string,string>={})=>new Request("http://localhost/api/protect",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
beforeEach(()=>{resetRateLimits();clearRecallCache();vi.unstubAllGlobals();});
it("rejects missing, malformed and impossible-date contracts",async()=>{
 for(const body of [{},{receipt:{...receipt(),purchaseDate:"2026-02-30"}}, {receipt:{...receipt(),items:[]}}, {receipt:{...receipt(),purchaseDate:"2099-01-01"}}]) expect((await protect(req(body))).status).toBe(400);
 expect((await protect(new Request("http://localhost/api/protect",{method:"POST",body:"{"}))).status).toBe(400);
});
it("enforces actual chunked bytes and cancels oversized streams",async()=>{
 const cancel=vi.fn();const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(8));c.enqueue(new Uint8Array(8));},cancel});
 expect(await boundedBody(new Request("http://localhost",{method:"POST",body:stream,duplex:"half"} as RequestInit),10)).toMatchObject({code:"too-large"});expect(cancel).toHaveBeenCalled();
 expect((await protect(new Request("http://localhost/api/protect",{method:"POST",body:" ".repeat(102401)}))).status).toBe(413);
});
it("blocks cross-site paid processing and ignores untrusted proxy addresses",async()=>{
 expect((await extract(new Request("http://localhost/api/extract",{method:"POST",headers:{origin:"https://evil.test"}}))).status).toBe(400);
 expect(clientKey(new Headers({"x-forwarded-for":"attacker"}))).toBe("shared");
});
it("returns grounded claims, no-store and no unrelated receipt data",async()=>{
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json([])));
 const response=await protect(req({receipt:receipt()}));const body=await response.json();
 expect(response.status).toBe(200);expect(response.headers.get("cache-control")).toBe("no-store");
 expect(body.data.claims).toHaveLength(2);expect(body.data.claims[0]).toMatchObject({eligibility:"missing-information",sources:[],deadline:null});
 expect(JSON.stringify(body)).not.toContain("api-key");
});
it("rejects invalid file types and missing multipart files",async()=>{
 const form=new FormData();form.append("file",new Blob(["MZ malicious file contents"]),"receipt.png");
 expect((await extract(new Request("http://localhost/api/extract",{method:"POST",body:form}))).status).toBe(415);
 expect((await extract(new Request("http://localhost/api/extract",{method:"POST",body:new FormData()}))).status).toBe(400);
});
it("throttles protect calls and returns Retry-After",async()=>{
 for(let i=0;i<30;i++) await protect(req({}));
 const response=await protect(req({}));expect(response.status).toBe(429);expect(response.headers.get("retry-after")).toBeTruthy();
});
it("health does not claim external readiness or leak secrets",async()=>{
 expect(await health().json()).toEqual({ok:true,service:"consumershield",mode:"stateless",externalServices:"not-probed"});
});

it("does not retain one request's receipt in another response", async()=>{
 vi.stubGlobal("fetch",vi.fn().mockImplementation(async()=>Response.json([])));
 const first=await protect(req({receipt:{...receipt(),merchant:"PRIVATE-STORE-A"}}));expect(first.status).toBe(200);
 const second=await protect(req({receipt:{...receipt(),merchant:"PRIVATE-STORE-B"}}));
 expect(await second.text()).not.toContain("PRIVATE-STORE-A");
});

it("oversize handling does not wait for an uncooperative stream cancellation", async()=>{
 const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(20));},cancel(){return new Promise(()=>{});}});
 const result=await boundedBody(new Request("http://localhost",{method:"POST",body:stream,duplex:"half"} as RequestInit),10);
 expect(result).toMatchObject({code:"too-large"});
});
