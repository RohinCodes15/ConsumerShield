"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "./dates";
import { demoPurchases, type Claim, type Purchase } from "./purchases";

// Purchases live only in this browser's localStorage. Nothing is sent anywhere.
const KEY = "consumershield:purchases:v1";
const listeners = new Set<() => void>();
let cache: Purchase[] | null = null;

function isPurchase(v: unknown): v is Purchase {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.id === "string" && typeof p.item === "string" && typeof p.merchant === "string" &&
    typeof p.price === "number" && typeof p.purchasedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.purchasedOn) &&
    typeof p.returnDays === "number" && typeof p.warrantyMonths === "number"
  );
}

/** Reads saved purchases. Anything missing or unreadable falls back to the demo data. */
export function parseStored(raw: string | null, today: string): Purchase[] {
  if (raw === null) return demoPurchases(today);
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data) && data.every(isPurchase)) return data;
  } catch {
    // fall through
  }
  return demoPurchases(today);
}

function read(): Purchase[] {
  if (cache) return cache;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // storage blocked: use demo data in memory
  }
  cache = parseStored(raw, todayIso());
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

export const addPurchase = (p: Purchase) => write([p, ...read()]);
export const removePurchase = (id: string) => write(read().filter((p) => p.id !== id));
export const setClaim = (id: string, claim: Claim) => write(read().map((p) => (p.id === id ? { ...p, claim } : p)));
export const resetDemo = () => write(demoPurchases(todayIso()));
