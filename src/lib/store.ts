"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "./dates";
import { createSeedPurchases, type ClaimStatus, type Purchase, type SavedProtection } from "./purchases";
import { withClaim, withDemoReset, withProtection, withPurchase, withoutPurchase } from "./storage";
import { KEY_V2, NOTICE_NOT_SAVED, loadPurchases, writePurchases, type LoadResult } from "./storage-migrate";

interface Snapshot { readonly purchases: readonly Purchase[]; readonly notice: string | null }

const EMPTY: Snapshot = { purchases: [], notice: null };
const listeners = new Set<() => void>();

let state: (LoadResult & Snapshot) | null = null;

function peek(): string | null | undefined {
  try { return localStorage.getItem(KEY_V2); } catch { return undefined; }
}

/** Loads (and if needed migrates) on first use, and again whenever another tab changes the stored copy. */
function read(): LoadResult & Snapshot {
  const stored = peek();
  if (state && stored === state.raw) return state;
  // Migration runs during render, so it must not notify subscribers.
  state = loadPurchases(localStorage, () => createSeedPurchases(todayIso()));
  return state;
}

function commit(list: readonly Purchase[]): void {
  const previous = read();
  if (!previous.writable) {
    // Writing now could overwrite rows that were never set aside, so changes stay in memory only.
    state = { ...previous, purchases: list };
  } else {
    const written = writePurchases(localStorage, list);
    state = written.ok
      ? { ...previous, purchases: list, raw: written.raw }
      : { ...previous, purchases: list, notice: NOTICE_NOT_SAVED };
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** Purchases saved on this device. `ready` is false until the browser copy has loaded; `notice` explains anything that could not be read or saved. */
export function usePurchases(): { purchases: readonly Purchase[]; ready: boolean; notice: string | null } {
  const snapshot = useSyncExternalStore<Snapshot>(subscribe, read, () => EMPTY);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { purchases: snapshot.purchases, notice: snapshot.notice, ready };
}

export const addPurchase = (p: Purchase): void => commit(withPurchase(read().purchases, p));
export const removePurchase = (id: string): void => commit(withoutPurchase(read().purchases, id));
export const setProtection = (id: string, protection: SavedProtection): void => commit(withProtection(read().purchases, id, protection));
export const setClaim = (id: string, claim: ClaimStatus): void => commit(withClaim(read().purchases, id, claim));
/** Replaces the made-up purchases and keeps everything scanned from a real receipt. */
export const resetDemo = (): void => commit(withDemoReset(read().purchases, createSeedPurchases(todayIso())));
