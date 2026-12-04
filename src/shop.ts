// Panier (conservé sur l'appareil) et stock réel de la boutique de démonstration NeuraWeb (gestion : /admin/).
import { useEffect, useSyncExternalStore } from 'react';
import { createRdv } from './rdv';
import { getProduct } from './data';

export const shop = createRdv('urbx');
type Live = { slug: string; price: number; stock: number };
type State = { lines: Record<string, number>; open: boolean; live: Record<string, Live> | null };

const KEY = 'urbx-cart';
const load = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};
let state: State = { lines: load(), open: false, live: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  if (patch.lines) { try { localStorage.setItem(KEY, JSON.stringify(state.lines)); } catch { /* stockage indisponible */ } }
  listeners.forEach((l) => l());
};

let pending: Promise<void> | null = null;
export function refreshStock() {
  pending ??= shop.products('fr')
    .then((items: Live[]) => set({ live: Object.fromEntries(items.map((i) => [i.slug, i])) }))
    .catch(() => {})
    .finally(() => { pending = null; });
  return pending;
}

export const stockOf = (id: string): number | null => (state.live ? state.live[id]?.stock ?? 0 : null);
export const priceOf = (id: string) => state.live?.[id]?.price ?? getProduct(id)?.price ?? 0;

export function setQty(id: string, qty: number) {
  const max = Math.min(stockOf(id) ?? 20, 20);
  const lines = { ...state.lines };
  const q = Math.max(0, Math.min(qty, max));
  if (q) lines[id] = q; else delete lines[id];
  set({ lines });
}
export function addToCart(id: string) { setQty(id, (state.lines[id] ?? 0) + 1); set({ open: true }); }
export const openCart = (open: boolean) => set({ open });
export const clearCart = () => set({ lines: {} });

export function useShop() {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
  useEffect(() => { if (!state.live) refreshStock(); }, []);
  return { ...s, count: Object.values(s.lines).reduce((a, b) => a + b, 0) };
}
