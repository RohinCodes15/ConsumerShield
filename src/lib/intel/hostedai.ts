/**
 * Operator-side gate for paid hosted extraction. Off unless HOSTED_AI_ENABLED=1, and capped per UTC day
 * (HOSTED_AI_DAILY_LIMIT, default 25). Process-local: also set a spend limit in the Anthropic console.
 */
const DEFAULT_DAILY_LIMIT = 25;
let usage = { day: "", count: 0 };

export function hostedAiConfigured(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.HOSTED_AI_ENABLED === "1" && Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_RECEIPT_MODEL);
}

/** Returns the API key and spends one daily slot, or undefined when disabled or the cap is spent. */
export function takeHostedAiKey(env: Readonly<Record<string, string | undefined>> = process.env, now: Date = new Date()): string | undefined {
  if (!hostedAiConfigured(env)) return undefined;
  const day = now.toISOString().slice(0, 10);
  const parsed = Number(env.HOSTED_AI_DAILY_LIMIT);
  const limit = Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_DAILY_LIMIT;
  const count = usage.day === day ? usage.count : 0;
  if (count >= limit) return undefined;
  usage = { day, count: count + 1 };
  return env.ANTHROPIC_API_KEY;
}

export function resetHostedAiUsage(): void { usage = { day: "", count: 0 }; }
