import { extractReceipt } from "@/lib/intel/extract";
import { fail, respond, boundedBody, requestOriginError } from "@/lib/intel/http";
import { clientKey, rateLimit } from "@/lib/intel/ratelimit";
import { MAX_UPLOAD_BYTES } from "@/lib/intel/upload";
import { todayIso } from "@/lib/dates";

export const maxDuration = 60;

const LIMIT_PER_MINUTE = 10;
const MULTIPART_OVERHEAD_BYTES = 200 * 1024;

/** Every failure leaves as the JSON envelope, never as an empty framework 500 the client cannot interpret. */
export async function POST(request: Request): Promise<Response> {
  try {
    return await handle(request);
  } catch (error) {
    // Name only: error messages from OCR or image libraries can quote receipt text.
    console.error("extract failed:", error instanceof Error ? error.name : "unknown");
    return respond(fail("internal", "Something went wrong reading that file. Try again or enter the details by hand."));
  }
}

async function handle(request: Request): Promise<Response> {
  const originError = requestOriginError(request);
  if (originError) return respond(originError);
  const limited = rateLimit(`extract:${clientKey(request.headers)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limited.allowed) return respond(fail("rate-limited", `Too many uploads. Wait ${limited.retryAfterSec} seconds and try again.`), { "retry-after": String(limited.retryAfterSec) });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) return respond(fail("too-large", "The file is too large. Use a smaller photo or a PDF."));

  const body = await boundedBody(request, MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES);
  if (!(body instanceof Uint8Array)) return respond(body);
  let form: FormData;
  try { form = await new Response(Buffer.from(body), { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData(); } catch { return respond(fail("bad-request", "The upload could not be read. Choose the file again.")); }
  const file = form.get("file");
  if (!(file instanceof File)) return respond(fail("bad-request", "No file was attached."));

  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await extractReceipt(bytes, { today: todayIso(), signal: request.signal });
  return respond(result, !result.ok && result.code === "rate-limited" ? { "retry-after": "5" } : undefined);
}
