import { expect, it, vi } from "vitest";
const mock=vi.hoisted(()=>({recognize:vi.fn(),terminate:vi.fn()}));
vi.mock("tesseract.js",()=>({createWorker:vi.fn(async()=>mock)}));
import { recognize } from "./ocr";
it("caps concurrent queued OCR jobs, drains the queue and recovers after a worker failure",async()=>{
 let release: ((value:{data:{text:string;confidence:number}})=>void)|undefined;
 mock.recognize.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;})).mockResolvedValue({data:{text:"Synthetic receipt",confidence:90}});
 const jobs=Array.from({length:4},()=>recognize(new Uint8Array([1])));
 await expect(recognize(new Uint8Array([1]))).rejects.toThrow("ocr-busy");
 await vi.waitFor(()=>expect(release).toBeDefined());release!({data:{text:"Synthetic receipt",confidence:90}});
 expect(await Promise.all(jobs)).toHaveLength(4);
 mock.recognize.mockRejectedValueOnce(new Error("synthetic decoder failure"));
 await expect(recognize(new Uint8Array([1]))).rejects.toThrow("synthetic decoder failure");
 expect(mock.terminate).toHaveBeenCalledOnce();
 await expect(recognize(new Uint8Array([1]))).resolves.toMatchObject({confidence:90});
});

it("times out worker startup and disposes a worker that arrives after the deadline",async()=>{
 vi.resetModules();
 const {createWorker}=await import("tesseract.js");
 let release: ((value:unknown)=>void)|undefined;
 vi.mocked(createWorker).mockImplementationOnce(()=>new Promise(resolve=>{release=resolve as (value:unknown)=>void;}));
 const {recognize:freshRecognize}=await import("./ocr");
 vi.useFakeTimers();
 try {
 const pending=freshRecognize(new Uint8Array([1]));
 const rejected=expect(pending).rejects.toThrow("ocr-timeout");
 await vi.advanceTimersByTimeAsync(30001);await rejected;
 const terminate=vi.fn().mockResolvedValue(undefined); const lateRead=vi.fn(); release!({terminate, recognize:lateRead});
 await vi.advanceTimersByTimeAsync(0);expect(terminate).toHaveBeenCalledOnce();expect(lateRead).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it("expires queued work without cancelling another caller's recognition", async () => {
 vi.resetModules();
 const {recognize:freshRecognize}=await import("./ocr");
 let release: ((value:{data:{text:string;confidence:number}})=>void)|undefined;
 mock.recognize.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 const active=freshRecognize(new Uint8Array([1]));
 await vi.waitFor(()=>expect(release).toBeDefined());
 const terminateBefore=mock.terminate.mock.calls.length;
 const controller=new AbortController();
 const waiting=freshRecognize(new Uint8Array([2]),controller.signal);
 const rejected=expect(waiting).rejects.toThrow("deadline");
 controller.abort(new Error("deadline"));await rejected;
 expect(mock.terminate.mock.calls.length).toBe(terminateBefore);
 release!({data:{text:"active result",confidence:90}});
 await expect(active).resolves.toMatchObject({text:"active result"});
 await new Promise(resolve=>setTimeout(resolve,0));
});
