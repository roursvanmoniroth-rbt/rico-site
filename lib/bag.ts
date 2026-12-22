"use client";
import { useSyncExternalStore } from "react";

/** One line in the customer's bag. Text and price are for display; the database decides both when ordering. */
export interface BagItem {
  code: string; colour_id: string; size_id: string; quantity: number;
  name_en: string; name_km: string; colour_en: string; colour_km: string; size: string;
  price: number | null; thumb: string | null;
}

export const MAX_QTY = 20;
const KEY = "bag";
const EMPTY: BagItem[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let items: BagItem[] = EMPTY;

function read(): BagItem[] {
  let next: string | null = null;
  try { next = localStorage.getItem(KEY); } catch { return items; }
  if (next !== raw) {
    raw = next;
    try { items = next ? (JSON.parse(next) as BagItem[]) : EMPTY; } catch { items = EMPTY; }
  }
  return items;
}

function write(next: BagItem[]) {
  items = next;
  raw = JSON.stringify(next);
  // Private browsing can refuse storage: the bag then lasts until the page is reloaded
  try { localStorage.setItem(KEY, raw); } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

const same = (a: BagItem, b: Pick<BagItem, "code" | "colour_id" | "size_id">) =>
  a.code === b.code && a.colour_id === b.colour_id && a.size_id === b.size_id;

export const useBag = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addToBag(item: BagItem) {
  const old = read().find((i) => same(i, item));
  const quantity = Math.min(MAX_QTY, (old?.quantity ?? 0) + item.quantity);
  write(old ? read().map((i) => (same(i, item) ? { ...item, quantity } : i)) : [...read(), item]);
}

/** Quantity 0 removes the line. */
export function setQuantity(item: BagItem, quantity: number) {
  write(quantity < 1 ? read().filter((i) => !same(i, item)) : read().map((i) => (same(i, item) ? { ...i, quantity: Math.min(MAX_QTY, quantity) } : i)));
}

export const clearBag = () => write(EMPTY);
