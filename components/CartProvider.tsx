"use client";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";

export interface CartLine { variantId: string; bundleId?: string; slug: string; name: string; variant: string; price: number; qty: number; categoryId: string; brand: string; image?: string }
interface Ctx {
  lines: CartLine[]; count: number; subtotal: number; open: boolean; setOpen: (v: boolean) => void;
  add: (l: Omit<CartLine, "qty">, qty?: number, openDelay?: number) => void; setQty: (id: string, q: number) => void; remove: (id: string) => void; clear: () => void;
}
const C = createContext<Ctx | null>(null);
const KEY = "store_cart_v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  // درج السلة بيتقفل مع أي انتقال لصفحة تانية (كان بيفضل مفتوح فوق صفحة الدفع على الديسكتوب).
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  const [ready, setReady] = useState(false);
  useEffect(() => { try { const raw = JSON.parse(localStorage.getItem(KEY) || "[]"); setLines(Array.isArray(raw) ? raw.filter((l) => l && typeof l.variantId === "string" && Number.isFinite(l.price) && Number.isInteger(l.qty) && l.qty > 0).map((l) => ({ ...l, qty: Math.min(l.qty, 20) })) : []); } catch {} setReady(true); }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(lines)); }, [lines, ready]);
  const v = useMemo<Ctx>(() => ({
    lines, open, setOpen,
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
    add: (l, qty = 1, openDelay = 0) => { setLines((p) => p.some((x) => x.variantId === l.variantId) ? p.map((x) => x.variantId === l.variantId ? { ...x, qty: Math.min(20, x.qty + qty) } : x) : [...p, { ...l, qty: Math.min(20, Math.max(1, Math.floor(qty))) }]); if (openDelay > 0) setTimeout(() => setOpen(true), openDelay); else setOpen(true); },
    setQty: (id, q) => setLines((p) => q <= 0 ? p.filter((x) => x.variantId !== id) : p.map((x) => x.variantId === id ? { ...x, qty: Math.min(q, 20) } : x)),
    remove: (id) => setLines((p) => p.filter((x) => x.variantId !== id)),
    clear: () => setLines([]),
  }), [lines, open]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export const useCart = () => { const c = useContext(C); if (!c) throw new Error("CartProvider missing"); return c; };
