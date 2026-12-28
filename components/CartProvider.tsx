"use client";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";

export interface CartLine { variantId: string; bundleId?: string; slug: string; name: string; variant: string; price: number; qty: number; categoryId: string; brand: string; image?: string;
  // أقصى كمية من المخزون (الباندلز فاضل منها ١–٢): السلة ما تعدّيهاش بدل ما
  // العميل يكتشف عند الدفع إن الطلب مرفوض. السيرفر لسه الحماية الحقيقية.
  maxQty?: number }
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
  // الدرج ما يفتحش فوق صفحة السلة نفسها: زرار سلة الهيدر/الدوك وانت واقف
  // على السلة كان بيفتح الدرج فوقها (فحص 2026-12-27). الحارس هنا مركزي
  // عشان أي زرار يفتح الدرج يخضع لنفس القاعدة.
  const onCartPage = /^\/(ar|en)\/cart\/?$/.test(path ?? "");
  const setOpenGuarded = (v: boolean) => { if (v && onCartPage) return; setOpen(v); };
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
          // maxQty صفر = بقى غير متاح: السطر بيفضل بكمّيته ومتعلّم،
          // حذفه قرار المالك/العميل مش حذف صامت عند التحميل.
          qty: Number.isInteger(l.maxQty) && l.maxQty === 0 ? Math.min(l.qty, 20) : Math.min(l.qty, 20, Number.isInteger(l.maxQty) && l.maxQty > 0 ? l.maxQty : 20),
          ...(Number.isInteger(l.maxQty) && l.maxQty >= 0 ? { maxQty: Math.min(l.maxQty, 20) } : {}), categoryId: String(l.categoryId ?? "").slice(0, 64),
          brand: String(l.brand ?? "").slice(0, 100),
          ...(typeof l.image === "string" && /^https?:\/\//.test(l.image) ? { image: l.image.slice(0, 500) } : {}),
        };
        const prev = merged.get(line.variantId);
        merged.set(line.variantId, prev ? { ...prev, qty: prev.maxQty === 0 ? Math.min(20, prev.qty + line.qty) : Math.min(20, prev.maxQty ?? 20, prev.qty + line.qty) } : line);
      }
      setLines([...merged.values()]);
    } catch { /* سلة تالفة = سلة فاضية */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* ممتلئ/ممنوع: السلة تكمل في الذاكرة */ } } }, [lines, ready]);
  // إعادة تسعير السلة من الكتالوج: أول ما السلة تتحمّل، وكل مرة تتفتح. العرض لو
  // خلص (أو بدأ) والسلة لسه فيها، البنود بترجع لسعر المنتج الحالي بدل ما تفضل
  // على سعر وقت الإضافة — نفس الرقم اللي صفحة المنتج والطلب بيحسبوا بيه.
  const idsKey = lines.filter((l) => !l.bundleId).map((l) => l.variantId).sort().join(",");
  // الباندلز كمان: سعرها ومخزونها بيتحدّثوا من نفس مصدر صفحة الباندل، بدل
  // ما يتجمّدوا وقت الإضافة. باندل اختفى من المصدر بيفضل زي ما هو لحد قرار
  // المالك في إزالته — هنا تحديث سعر/سقف بس، مفيش حذف صامت.
  const bundleIdsKey = lines.filter((l) => l.bundleId).map((l) => l.bundleId as string).sort().join(",");
  useEffect(() => {
    if (!ready || (!idsKey && !bundleIdsKey)) return;
    let dead = false;
    fetch("/api/cart-prices/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: idsKey ? idsKey.split(",") : [], bundleIds: bundleIdsKey ? bundleIdsKey.split(",") : [] }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { prices?: Record<string, number>; bundles?: Record<string, { price: number; max?: number }>; stock?: Record<string, number> } | null) => {
        if (dead || !d) return;
        const prices = d.prices ?? {};
        const bundles = d.bundles ?? {};
        const stock = d.stock ?? {};
        setLines((prev) => {
          let changed = false;
          const next = prev.map((l) => {
            if (l.bundleId) {
              const b = bundles[l.bundleId];
              if (!b || !Number.isFinite(b.price) || b.price < 0) return l;
              const maxQty = Number.isInteger(b.max) && (b.max as number) >= 0 ? Math.min(b.max as number, 20) : l.maxQty;
              // صفر = غير متاح: السطر بيفضل بكمّيته ومتعلّم «غير متاح»،
              // من غير حذف صامت (قرار الحذف للمالك).
              const qty = maxQty && maxQty > 0 ? Math.min(l.qty, maxQty) : l.qty;
              if (b.price === l.price && maxQty === l.maxQty && qty === l.qty) return l;
              changed = true;
              return { ...l, price: b.price, qty, ...(maxQty !== undefined ? { maxQty } : {}) };
            }
            const v = prices[l.variantId];
            const price = Number.isFinite(v) && v >= 0 ? v : l.price;
            // سقف المخزون بيتحدّث قراءةً فقط زي الباندل: لو اتوفر تاني
            // السقف بيفتح، ولو بقى صفر السطر يتعلم «غير متاح» من غير حذف.
            const st = stock[l.variantId];
            const maxQty = Number.isInteger(st) && st >= 0 ? Math.min(st, 20) : l.maxQty;
            const qty = maxQty && maxQty > 0 ? Math.min(l.qty, maxQty) : l.qty;
            if (price === l.price && maxQty === l.maxQty && qty === l.qty) return l;
            changed = true;
            return { ...l, price, qty, ...(maxQty !== undefined ? { maxQty } : {}) };
          });
          return changed ? next : prev;
        });
      })
      .catch(() => { /* الشبكة وقعت: السلة تفضل على سعرها الحالي */ });
    return () => { dead = true; };
  }, [ready, open, idsKey, bundleIdsKey]);
  const v = useMemo<Ctx>(() => ({
    lines, open, setOpen: setOpenGuarded,
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
    add: (l, qty = 1, openDelay = 0) => { const freshCap = l.maxQty !== undefined && l.maxQty !== null && Number.isFinite(l.maxQty) ? Math.min(20, Math.max(0, Math.floor(l.maxQty))) : undefined; const cap = freshCap ?? 20; setLines((p) => p.some((x) => x.variantId === l.variantId) ? p.map((x) => { if (x.variantId !== l.variantId) return x; /* السقف الطازج من صفحة المنتج/الباندل بيكسب على المحفوظ القديم، فإعادة الإضافة بعد ما المخزون يزيد بتفتح السقف بدل ما تفضل قافلة عند الأقل. */ const keep = freshCap ?? x.maxQty ?? 20; return { ...x, maxQty: keep, qty: keep > 0 ? Math.min(keep, x.qty + qty) : x.qty }; }) : [...p, { ...l, maxQty: cap, qty: Math.min(cap, Math.max(1, Math.floor(qty))) }]); if (openDelay > 0) setTimeout(() => setOpenGuarded(true), openDelay); else setOpenGuarded(true); },
    setQty: (id, q) => setLines((p) => !Number.isFinite(q) || q <= 0 ? p.filter((x) => x.variantId !== id) : p.map((x) => x.variantId === id ? { ...x, qty: x.maxQty === 0 ? Math.min(Math.floor(q), x.qty) : Math.min(Math.floor(q), 20, x.maxQty ?? 20) } : x)),
    remove: (id) => setLines((p) => p.filter((x) => x.variantId !== id)),
    clear: () => setLines([]),
  }), [lines, open, onCartPage]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export const useCart = () => { const c = useContext(C); if (!c) throw new Error("CartProvider missing"); return c; };
