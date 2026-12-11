import type { ProtectionResponse } from "./claims";
import type { ApiResult, ReceiptDraft, VerifiedReceipt } from "./schema";

const NETWORK_ERROR = { ok: false, code: "internal", message: "We could not reach the server. Check your connection and try again." } as const;

async function call<T>(input: string, init: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(input, init);
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null && "ok" in body) return body as ApiResult<T>;
    return NETWORK_ERROR;
  } catch {
    return NETWORK_ERROR;
  }
}

export const extractFile = (file: File, consentToHostedAi: boolean): Promise<ApiResult<{ draft: ReceiptDraft }>> => {
  const form = new FormData();
  form.set("file", file);
  if (consentToHostedAi) form.set("consent", "vision");
  return call("/api/extract", { method: "POST", body: form });
};

export const checkProtection = (receipt: VerifiedReceipt): Promise<ApiResult<ProtectionResponse>> =>
  call("/api/protect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ receipt }) });

export async function hostedAiAvailable(): Promise<boolean> {
  try {
    const res = await fetch("/api/capabilities");
    const body = (await res.json()) as { vision?: boolean };
    return body.vision === true;
  } catch {
    return false;
  }
}
