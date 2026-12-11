/**
 * Fixed-window limiter in process memory. Demo-grade only: it does not hold across serverless
 * instances, and the client address comes from a header that a proxy must set honestly.
 */
const buckets = new Map<string, { windowStart: number; count: number }>();
const MAX_KEYS = 5000;

export function rateLimit(key: string, limit: number, windowMs: number, now: number = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const b = buckets.get(key);
  if (!b || now - b.windowStart >= windowMs) {
    if (buckets.size >= MAX_KEYS) buckets.delete(buckets.keys().next().value as string);
    buckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (b.count >= limit) return { allowed: false, retryAfterSec: Math.ceil((b.windowStart + windowMs - now) / 1000) };
  b.count++;
  return { allowed: true, retryAfterSec: 0 };
}

export function clientKey(headers: Headers): string {
  if (process.env.TRUST_PROXY_HEADERS !== "1") return "shared";
  return (headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "shared").slice(0, 100);
}

export function resetRateLimits(): void { buckets.clear(); }
