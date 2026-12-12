import type { ApiError, ApiErrorCode, ApiResult } from "./schema";

const STATUS: Record<ApiErrorCode, number> = {
  "invalid-upload": 400, "bad-request": 400, "unsupported-type": 415, "too-large": 413, "scanned-pdf": 422,
  "extraction-failed": 422, "rate-limited": 429, timeout: 504, internal: 500,
};

export const fail = (code: ApiErrorCode, message: string): ApiError => ({ ok: false, code, message });

/** One envelope for every response: { ok: true, data } or { ok: false, code, message }. */
export function respond<T>(result: ApiResult<T>, extraHeaders?: Record<string, string>): Response {
  return Response.json(result, { status: result.ok ? 200 : STATUS[result.code], headers: { "cache-control": "no-store", ...extraHeaders } });
}

/** Enforce the actual stream size, including chunked bodies and dishonest Content-Length. */
export async function boundedBody(request: Request, limit: number): Promise<Uint8Array | ApiError> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("body-timeout")), 10_000); });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), timeout]);
      if (done) break;
      size += value.byteLength;
      if (size > limit) { void reader.cancel().catch(() => undefined); return fail("too-large", "The request is too large."); }
      chunks.push(value);
    }
  } catch { void reader.cancel().catch(() => undefined); return fail("bad-request", "The request could not be read."); }
  finally { clearTimeout(timer); reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

/** No cookie-backed accounts exist; reject cross-origin browser requests that could consume local processing resources. */
export function requestOriginError(request: Request): ApiError | null {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("bad-request", "Cross-site requests are not supported.");
  if (origin && origin !== new URL(request.url).origin) return fail("bad-request", "Cross-origin requests are not supported.");
  return null;
}
