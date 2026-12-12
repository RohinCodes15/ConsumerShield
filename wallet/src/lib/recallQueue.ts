import { itemKey } from "./insights";
import { checkItem, type CheckResult } from "./recalls";

// Checks many item names without flooding the recall services:
// the same product is only looked up once, and at most four lookups run at a time.

const CONCURRENCY = 4;
const memo = new Map<string, Promise<CheckResult>>();

export function checkName(name: string, today: string): Promise<CheckResult> {
  const key = `${today}|${itemKey(name)}`;
  let p = memo.get(key);
  if (!p) {
    p = queued(() => checkItem(name, today));
    memo.set(key, p);
    // Don't keep failures: the next check should try again.
    p.then((r) => { if (r.status === "error") memo.delete(key); });
  }
  return p;
}

let running = 0;
const waiting: (() => void)[] = [];

async function queued<T>(task: () => Promise<T>): Promise<T> {
  if (running >= CONCURRENCY) await new Promise<void>((resolve) => waiting.push(resolve));
  running++;
  try {
    return await task();
  } finally {
    running--;
    waiting.shift()?.();
  }
}
