"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "./dates";
import { createSeedPurchases, type ClaimStatus, type Purchase } from "./purchases";
import { parsePurchases, withClaim, withPurchase, withoutPurchase } from "./storage";

const KEY = "consumershield.demo.v1";
const EMPTY: readonly Purchase[] = [];
const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cached: readonly Purchase[] | null = null;

function save(list: readonly Purchase[]): void {
  const json = JSON.stringify(list);
  localStorage.setItem(KEY, json);
  cachedRaw = json;
  cached = list;
}

function persist(list: readonly Purchase[]): void {
  save(list);
  listeners.forEach((notify) => notify());
}

function read(): readonly Purchase[] {
  const stored = localStorage.getItem(KEY);
  if (cached && stored === cachedRaw) return cached;
  const parsed = parsePurchases(stored);
  if (parsed) {
    cachedRaw = stored;
    cached = parsed;
    return parsed;
  }
  // Seeding runs during render, so it must not notify subscribers.
  const seed = createSeedPurchases(todayIso());
  save(seed);
  return seed;
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** Purchases saved on this device. `ready` is false until the browser copy has loaded. */
export function usePurchases(): { purchases: readonly Purchase[]; ready: boolean } {
  const purchases = useSyncExternalStore(subscribe, read, () => EMPTY);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { purchases, ready };
}

export const addPurchase = (p: Purchase): void => persist(withPurchase(read(), p));
export const removePurchase = (id: string): void => persist(withoutPurchase(read(), id));
export const setClaim = (id: string, claim: ClaimStatus): void => persist(withClaim(read(), id, claim));
export const resetDemo = (): void => persist(createSeedPurchases(todayIso()));
