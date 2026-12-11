import { extractReceipt } from "@/lib/intel/extract";
import { fail, respond, boundedBody, requestOriginError } from "@/lib/intel/http";
import { clientKey, rateLimit } from "@/lib/intel/ratelimit";
import { MAX_UPLOAD_BYTES } from "@/lib/intel/upload";
import { takeHostedAiKey } from "@/lib/intel/hostedai";
import { todayIso } from "@/lib/dates";

export const maxDuration = 60;

const LIMIT_PER_MINUTE = 10;
const MULTIPART_OVERHEAD_BYTES = 200 * 1024;

export async function POST(request: Request): Promise<Response> {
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
  const consented = form.get("consent") === "vision";
  const result = await extractReceipt(bytes, {
    today: todayIso(),
    useVision: consented,
    visionKey: consented ? takeHostedAiKey() : undefined,
  });
  return respond(result);
}
