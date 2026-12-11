import { claimGuidance } from "@/lib/intel/claims";
import { fail, respond, boundedBody, requestOriginError } from "@/lib/intel/http";
import { evaluateProtection } from "@/lib/intel/protect";
import { clientKey, rateLimit } from "@/lib/intel/ratelimit";
import { VerifiedReceiptSchema } from "@/lib/intel/schema";
import { todayIso } from "@/lib/dates";

export const maxDuration = 60;

const LIMIT_PER_MINUTE = 30;
const MAX_BODY_BYTES = 100 * 1024;

export async function POST(request: Request): Promise<Response> {
  const originError = requestOriginError(request);
  if (originError) return respond(originError);
  const limited = rateLimit(`protect:${clientKey(request.headers)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limited.allowed) return respond(fail("rate-limited", `Too many checks. Wait ${limited.retryAfterSec} seconds and try again.`), { "retry-after": String(limited.retryAfterSec) });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return respond(fail("too-large", "The request is too large."));

  const bytes = await boundedBody(request, MAX_BODY_BYTES);
  if (!(bytes instanceof Uint8Array)) return respond(bytes);
  let body: unknown;
  try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { return respond(fail("bad-request", "The request was not valid JSON.")); }
  const parsed = VerifiedReceiptSchema.safeParse((body as { receipt?: unknown } | null)?.receipt);
  if (!parsed.success) return respond(fail("bad-request", "The receipt details are incomplete. Add the store, date and at least one item."));

  if (parsed.data.purchaseDate > todayIso()) return respond(fail("bad-request", "Purchase date cannot be in the future."));

  try {
    const protection = await evaluateProtection(parsed.data, todayIso());
    return respond({ ok: true, data: { ...protection, claims: claimGuidance(protection) } });
  } catch {
    return respond(fail("internal", "Something went wrong while checking protection. Try again."));
  }
}
