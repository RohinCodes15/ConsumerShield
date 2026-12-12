"use client";

import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { formatDay, formatMoney } from "@/lib/dates";
import { spent, type Purchase } from "@/lib/purchases";
import { usePurchases } from "@/lib/store";
import { ReceiptSheet } from "./ReceiptSheet";

/** One receipt as a row. Clicking opens its full details. */
export function ReceiptRow({ purchase, onOpen }: { purchase: Purchase; onOpen: () => void }) {
  const flagged = purchase.items.filter((i) => (purchase.recalls[i.id] ?? []).length > 0).length;
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-white p-4 text-left hover:border-line-strong hover:bg-canvas/40">
        <span className="min-w-0">
          <span className="block truncate">{purchase.merchant}</span>
          <span className="text-sm text-muted">
            {formatDay(purchase.purchasedOn)} · {CATEGORIES[purchase.category].label} · {purchase.items.length} {purchase.items.length === 1 ? "item" : "items"}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3 text-sm">
          {flagged > 0 && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs text-danger">{flagged} possible {flagged === 1 ? "recall" : "recalls"}</span>}
          {purchase.example && <span className="hidden rounded-full bg-canvas px-2 py-0.5 text-xs text-muted sm:inline">Example</span>}
          <span className="tabular">{formatMoney(spent(purchase))}</span>
        </span>
      </button>
    </li>
  );
}

/** Opens a receipt by id, including from the address (#id) after saving a scan. */
export function useOpenReceipt() {
  const { purchases } = usePurchases();
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const fromHash = () => { const id = decodeURIComponent(window.location.hash.slice(1)); if (id) setOpenId(id); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const close = () => {
    setOpenId(null);
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  };
  const open = purchases.find((p) => p.id === openId);
  const sheet = open ? <ReceiptSheet key={open.id} purchase={open} onClose={close} /> : null;
  return { openReceipt: setOpenId, sheet };
}
