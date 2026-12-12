import { normalizePurchase } from "./storage";
import type { Purchase } from "./purchases";

export const KEY_V1 = "consumershield.demo.v1";
export const KEY_V2 = "consumershield.purchases.v2";
export const KEY_QUARANTINE = "consumershield.quarantine.v1";

const MAX_QUARANTINED = 200;

export const NOTICE_SET_ASIDE = "Some saved purchases couldn't be read. They were set aside in this browser, not deleted.";
export const NOTICE_UNSAFE = "Some saved purchases couldn't be read, and this browser has no room to set them aside. Nothing was deleted or changed, and new changes are not being saved.";
export const NOTICE_NOT_SAVED = "This browser couldn't save your purchases, so changes will be lost when you close the tab. Nothing already saved was deleted.";
export const NOTICE_BLOCKED = "This browser is blocking storage, so your purchases can't be saved here.";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadResult {
  readonly purchases: readonly Purchase[];
  /** The v2 text as stored, so the caller can tell when another tab changed it. `undefined` when storage cannot be read. */
  readonly raw: string | null | undefined;
  readonly notice: string | null;
  /** False when writing could overwrite data that has not been set aside. */
  readonly writable: boolean;
}

const envelope = (purchases: readonly Purchase[]) => JSON.stringify({ version: 2, purchases });

function tryParse(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}

function trySet(storage: StorageLike, key: string, value: string): boolean {
  try { storage.setItem(key, value); return true; } catch { return false; }
}

/** Writes the whole list and reads it back. Never throws; a full or blocked store leaves the old value in place. */
export function writePurchases(storage: StorageLike, list: readonly Purchase[]): { ok: true; raw: string } | { ok: false } {
  const raw = envelope(list);
  try {
    storage.setItem(KEY_V2, raw);
    return storage.getItem(KEY_V2) === raw ? { ok: true, raw } : { ok: false };
  } catch {
    return { ok: false };
  }
}

/** A claim message is rebuilt on demand, so a copy never goes into the quarantine either. */
const withoutDrafts = (value: unknown): unknown => typeof value === "string" ? value : JSON.parse(JSON.stringify(value, (key, v: unknown) => (key === "draft" ? undefined : v)));

/** Keeps rows we could not read, untouched except for claim messages, so they can be recovered. False when they could not be kept. */
function setAside(storage: StorageLike, rejected: readonly unknown[], today: string): boolean {
  if (rejected.length === 0) return true;
  let items: unknown[] = [];
  try {
    const existing = storage.getItem(KEY_QUARANTINE);
    if (existing) {
      const parsed = tryParse(existing) as { items?: unknown } | undefined;
      // A damaged quarantine is itself kept, as text, ahead of the new entries.
      items = Array.isArray(parsed?.items) ? parsed.items : [{ on: today, item: existing }];
    }
  } catch {
    return false;
  }
  const next = [...items, ...rejected.map((item) => ({ on: today, item: withoutDrafts(item) }))];
  if (next.length > MAX_QUARANTINED) return false;
  return trySet(storage, KEY_QUARANTINE, JSON.stringify({ items: next }));
}

function partition(rows: readonly unknown[]): { kept: Purchase[]; rejected: unknown[] } {
  const kept: Purchase[] = [];
  const rejected: unknown[] = [];
  for (const row of rows) {
    const purchase = normalizePurchase(row);
    if (purchase) kept.push(purchase); else rejected.push(row);
  }
  return { kept, rejected };
}

/** Rows from a stored value. A value that is not a list of rows is returned whole as one rejected entry. */
function rowsOf(text: string, field: "array" | "envelope"): { rows: unknown[]; whole: boolean } {
  const data = tryParse(text);
  if (field === "array" && Array.isArray(data)) return { rows: data, whole: false };
  const list = (data as { version?: unknown; purchases?: unknown } | undefined)?.purchases;
  if (field === "envelope" && (data as { version?: unknown } | undefined)?.version === 2 && Array.isArray(list)) return { rows: list, whole: false };
  return { rows: [text], whole: true };
}

/**
 * Loads the saved purchases. Every path keeps the original data until the new copy is written and read back,
 * sets aside rows it cannot read instead of dropping them, and seeds demo data only when nothing was ever saved.
 */
export function loadPurchases(storage: StorageLike, seed: () => Purchase[], today = new Date().toISOString().slice(0, 10)): LoadResult {
  let v2: string | null;
  let v1: string | null = null;
  try {
    v2 = storage.getItem(KEY_V2);
    if (v2 === null) v1 = storage.getItem(KEY_V1);
  } catch {
    return { purchases: seed(), raw: undefined, notice: NOTICE_BLOCKED, writable: false };
  }

  if (v2 !== null) {
    const { rows, whole } = rowsOf(v2, "envelope");
    const { kept, rejected } = whole ? { kept: [], rejected: rows } : partition(rows);
    if (rejected.length === 0) return { purchases: kept, raw: v2, notice: null, writable: true };
    if (!setAside(storage, rejected, today)) return { purchases: kept, raw: v2, notice: NOTICE_UNSAFE, writable: false };
    const written = writePurchases(storage, kept);
    return written.ok
      ? { purchases: kept, raw: written.raw, notice: NOTICE_SET_ASIDE, writable: true }
      : { purchases: kept, raw: v2, notice: NOTICE_NOT_SAVED, writable: true };
  }

  if (v1 !== null) {
    const { rows, whole } = rowsOf(v1, "array");
    const { kept, rejected } = whole ? { kept: [], rejected: rows } : partition(rows);
    if (!setAside(storage, rejected, today)) return { purchases: kept, raw: null, notice: NOTICE_UNSAFE, writable: false };
    const written = writePurchases(storage, kept);
    if (!written.ok) return { purchases: kept, raw: null, notice: NOTICE_NOT_SAVED, writable: true };
    // v2 is written and read back, and anything unreadable is set aside, so the old copy can go.
    try { storage.removeItem(KEY_V1); } catch { /* a leftover v1 is harmless: v2 wins on the next load */ }
    return { purchases: kept, raw: written.raw, notice: rejected.length ? NOTICE_SET_ASIDE : null, writable: true };
  }

  const seeds = seed();
  const written = writePurchases(storage, seeds);
  return written.ok
    ? { purchases: seeds, raw: written.raw, notice: null, writable: true }
    : { purchases: seeds, raw: null, notice: NOTICE_NOT_SAVED, writable: true };
}
