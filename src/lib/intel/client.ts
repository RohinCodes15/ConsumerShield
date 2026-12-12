import type { ProtectionResponse } from "./claims";
import type { ApiResult, ReceiptDraft, VerifiedReceipt } from "./schema";

// Only a request that never got an HTTP response is a connection problem. Anything else reached the server.
const NETWORK_ERROR = { ok: false, code: "internal", message: "We could not reach the server. Check your connection and try again." } as const;
const CANCELLED = { ok: false, code: "internal", message: "The request was cancelled." } as const;

/** The server answered, but not with our JSON envelope: a crashed route, a stale build or a proxy error page. */
const unexpectedResponse = (status: number) => ({
  ok: false, code: "internal",
  message: status >= 500
    ? `The server had a problem (HTTP ${status}). Reload the page and try again. If it keeps happening, restart the app.`
    : `The server sent an unexpected reply (HTTP ${status}). Reload the page and try again.`,
}) as const;

async function call<T>(input: string, init: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    return init.signal?.aborted ? CANCELLED : NETWORK_ERROR;
  }
  try {
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null && "ok" in body) return body as ApiResult<T>;
  } catch {
    // An empty or non-JSON body falls through to the same message as a body without our envelope.
  }
  if (init.signal?.aborted) return CANCELLED;
  return unexpectedResponse(res.status);
}

export const extractFile = (file: File, signal?: AbortSignal): Promise<ApiResult<{ draft: ReceiptDraft }>> => {
  const form = new FormData();
  form.set("file", file);
  return call("/api/extract", { method: "POST", body: form, signal });
};

export const checkProtection = (receipt: VerifiedReceipt, signal?: AbortSignal): Promise<ApiResult<ProtectionResponse>> =>
  call("/api/protect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ receipt }), signal });
