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
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      const merged = new Map<string, CartLine>();
      if (Array.isArray(raw)) for (const l of raw.slice(0, 50)) {
        if (!l || typeof l.variantId !== "string" || !l.variantId || l.variantId.length > 64) continue;
        if (!Number.isFinite(l.price) || l.price < 0 || l.price > 1000000) continue;
        if (!Number.isInteger(l.qty) || l.qty <= 0) continue;
        const line: CartLine = {
          variantId: l.variantId,
          ...(typeof l.bundleId === "string" && l.bundleId ? { bundleId: l.bundleId.slice(0, 64) } : {}),
          slug: String(l.slug ?? "").slice(0, 64), name: String(l.name ?? "").slice(0, 200),
          variant: String(l.variant ?? "").slice(0, 200), price: l.price,
          qty: Math.min(l.qty, 20), categoryId: String(l.categoryId ?? "").slice(0, 64),
          brand: String(l.brand ?? "").slice(0, 100),
          ...(typeof l.image === "string" && /^https?:\/\//.test(l.image) ? { image: l.image.slice(0, 500) } : {}),
        };
        const prev = merged.get(line.variantId);
        merged.set(line.variantId, prev ? { ...prev, qty: Math.min(20, prev.qty + line.qty) } : line);
      }
      setLines([...merged.values()]);
    } catch { /* سلة تالفة = سلة فاضية */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* ممتلئ/ممنوع: السلة تكمل في الذاكرة */ } } }, [lines, ready]);
  const v = useMemo<Ctx>(() => ({
    lines, open, setOpen,
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
    add: (l, qty = 1, openDelay = 0) => { setLines((p) => p.some((x) => x.variantId === l.variantId) ? p.map((x) => x.variantId === l.variantId ? { ...x, qty: Math.min(20, x.qty + qty) } : x) : [...p, { ...l, qty: Math.min(20, Math.max(1, Math.floor(qty))) }]); if (openDelay > 0) setTimeout(() => setOpen(true), openDelay); else setOpen(true); },
    setQty: (id, q) => setLines((p) => !Number.isFinite(q) || q <= 0 ? p.filter((x) => x.variantId !== id) : p.map((x) => x.variantId === id ? { ...x, qty: Math.min(Math.floor(q), 20) } : x)),
    remove: (id) => setLines((p) => p.filter((x) => x.variantId !== id)),
    clear: () => setLines([]),
  }), [lines, open]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export const useCart = () => { const c = useContext(C); if (!c) throw new Error("CartProvider missing"); return c; };
