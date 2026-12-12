"use client";

import { useSyncExternalStore } from "react";
import { CATEGORIES, guessCategory } from "./categories";
import type { Claim, Item, Purchase } from "./purchases";
import type { RecallMatch } from "./recalls";

// Purchases live only in this browser's localStorage. Nothing is sent anywhere.
// Only the parsed store, date and item names are kept: never the photo or the raw receipt text.
const KEY = "consumershield:purchases:v2";
const listeners = new Set<() => void>();
let cache: Purchase[] | null = null;

function isItem(v: unknown): v is Item {
  const i = v as Record<string, unknown>;
  return !!i && typeof i.id === "string" && typeof i.name === "string" && (i.price === null || typeof i.price === "number");
}

function isPurchase(v: unknown): v is Purchase {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.id === "string" && typeof p.merchant === "string" &&
    typeof p.purchasedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.purchasedOn) &&
    typeof p.returnDays === "number" && Array.isArray(p.items) && p.items.every(isItem) &&
    !!p.recalls && typeof p.recalls === "object"
  );
}

/** Fills in fields that older saved receipts don't have. */
function upgrade(p: Purchase): Purchase {
  const category = p.category && p.category in CATEGORIES ? p.category : guessCategory(p.merchant, p.items.map((i) => i.name).join("\n"));
  return { ...p, category, total: typeof p.total === "number" ? p.total : null };
}

/** Reads saved purchases. Anything missing or unreadable starts an empty list. */
export function parseStored(raw: string | null): Purchase[] {
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) return data.filter(isPurchase).map(upgrade);
  } catch {
    // fall through
  }
  return [];
}

function read(): Purchase[] {
  if (cache) return cache;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // storage blocked: keep the list in memory only
  }
  cache = parseStored(raw);
  return cache;
}

function write(next: Purchase[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: keep the in-memory copy
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { cache = null; listener(); }
  };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

const EMPTY: Purchase[] = [];

export function usePurchases(): { purchases: Purchase[]; ready: boolean } {
  const purchases = useSyncExternalStore(subscribe, read, () => EMPTY);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { purchases, ready };
}

const update = (id: string, change: (p: Purchase) => Purchase) => write(read().map((p) => (p.id === id ? change(p) : p)));

const newestFirst = (list: Purchase[]) => [...list].sort((a, b) => b.purchasedOn.localeCompare(a.purchasedOn));

export const addPurchase = (p: Purchase) => write(newestFirst([p, ...read().filter((x) => x.id !== p.id)]));
export const updatePurchase = (id: string, change: Partial<Purchase>) => write(newestFirst(read().map((p) => (p.id === id ? { ...p, ...change } : p))));
export const addExamples = (list: Purchase[]) => write(newestFirst([...read().filter((p) => !p.example), ...list]));
export const removeExamples = () => write(read().filter((p) => !p.example));
export const removePurchase = (id: string) => write(read().filter((p) => p.id !== id));
export const clearAll = () => write([]);
export const setClaim = (id: string, claim: Claim) => update(id, (p) => ({ ...p, claim }));
export const setRecalls = (id: string, recalls: Record<string, RecallMatch[]>, checkedOn: string) =>
  update(id, (p) => ({ ...p, recalls, checkedOn }));
