"use client";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";

export interface CartLine { variantId: string; bundleId?: string; slug: string; name: string; nameAr?: string; nameEn?: string; variant: string; price: number; qty: number; categoryId: string; brand: string; image?: string;
  // أقصى كمية من المخزون (الباندلز فاضل منها ١–٢): السلة ما تعدّيهاش بدل ما
  // العميل يكتشف عند الدفع إن الطلب مرفوض. السيرفر لسه الحماية الحقيقية.
  maxQty?: number }
interface Ctx {
  lines: CartLine[]; count: number; subtotal: number; open: boolean; setOpen: (v: boolean) => void;
  add: (l: Omit<CartLine, "qty">, qty?: number, openDelay?: number) => boolean; setQty: (id: string, q: number) => void; remove: (id: string) => void; clear: () => void; clearSent: (sent: { variantId: string; qty: number }[]) => void;
}
const C = createContext<Ctx | null>(null);
const KEY = "store_cart_v1";

// سقوف API الطلبات الحالية: كمية باندل ≤١٠ وسطور باندل ≤٢٠ (منتج ≤٢٠/٥٠ سطر).
// الواجهة والسلة بيقفوا عند نفس الحدود برسالة واضحة بدل رفض عند الدفع.
const BUNDLE_QTY_CAP = 10;
const BUNDLE_LINES_CAP = 20;

// تحقق واحد للسلة المحفوظة، بيستخدم عند التحميل ومزامنة التبويبات.
function parseCart(rawText: string | null): CartLine[] {
  try {
    const raw = JSON.parse(rawText || "[]");
    const merged = new Map<string, CartLine>();
    if (Array.isArray(raw)) for (const l of raw.slice(0, 500)) {
      if (!l || typeof l.variantId !== "string" || !l.variantId || l.variantId.length > 64) continue;
      if (!Number.isFinite(l.price) || l.price < 0 || l.price > 1000000) continue;
      if (!Number.isInteger(l.qty) || l.qty <= 0) continue;
      const isBundle = typeof l.bundleId === "string" && !!l.bundleId;
      const qtyCap = isBundle ? BUNDLE_QTY_CAP : 20;
      const line: CartLine = {
        variantId: l.variantId,
        ...(isBundle ? { bundleId: l.bundleId.slice(0, 64) } : {}),
        slug: String(l.slug ?? "").slice(0, 64), name: String(l.name ?? "").slice(0, 200),
        ...(typeof l.nameAr === "string" && l.nameAr ? { nameAr: l.nameAr.slice(0, 200) } : {}),
        ...(typeof l.nameEn === "string" && l.nameEn ? { nameEn: l.nameEn.slice(0, 200) } : {}),
        variant: String(l.variant ?? "").slice(0, 200), price: l.price,
        qty: Number.isInteger(l.maxQty) && l.maxQty === 0 ? Math.min(l.qty, qtyCap) : Math.min(l.qty, qtyCap, Number.isInteger(l.maxQty) && l.maxQty > 0 ? l.maxQty : qtyCap),
        ...(Number.isInteger(l.maxQty) && l.maxQty >= 0 ? { maxQty: Math.min(l.maxQty, qtyCap) } : {}), categoryId: String(l.categoryId ?? "").slice(0, 64),
        brand: String(l.brand ?? "").slice(0, 100),
        ...(typeof l.image === "string" && /^https?:\/\//.test(l.image) ? { image: l.image.slice(0, 500) } : {}),
      };
      const prev = merged.get(line.variantId);
      merged.set(line.variantId, prev ? { ...prev, qty: prev.maxQty === 0 ? Math.min(qtyCap, prev.qty + line.qty) : Math.min(qtyCap, prev.maxQty ?? qtyCap, prev.qty + line.qty) } : line);
    }
    let bundles = 0;
    // القص بعد التحقق والدمج: سطور تالفة في الأول ما تدفعش سطور صالحة للضياع.
    return [...merged.values()].filter((l) => !l.bundleId || ++bundles <= BUNDLE_LINES_CAP).slice(0, 50);
  } catch { return []; }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  // رسالة رفض الإضافة (سلة ممتلئة/منتج نفد): بتظهر للعميل بدل فشل صامت
  // أو فشل متأخر عند الدفع. مفيش نظام تنبيهات عام في الموقع، فالرسالة
  // بتترندر هنا من نفس المزوّد.
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  };
  // مرآة فورية للسطور: حد الـ٥٠ سطرًا لازم يتحسب على أحدث حالة حتى لو
  // العميل ضاف بسرعة قبل إعادة الرندر.
  const linesRef = useRef<CartLine[]>([]);
  useEffect(() => { linesRef.current = lines; }, [lines]);
  const applyLines = (next: CartLine[]) => { linesRef.current = next; setLines(next); };
  // درج السلة بيتقفل مع أي انتقال لصفحة تانية (كان بيفضل مفتوح فوق صفحة الدفع على الديسكتوب).
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  // الدرج ما يفتحش فوق صفحة السلة نفسها: زرار سلة الهيدر/الدوك وانت واقف
  // على السلة كان بيفتح الدرج فوقها (فحص 2026-12-27). الحارس هنا مركزي
  // عشان أي زرار يفتح الدرج يخضع لنفس القاعدة.
  const onCartPage = /^\/(ar|en)\/cart\/?$/.test(path ?? "");
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  // الحارس بيقرا المسار وقت التنفيذ لا وقت الجدولة: فتح مؤجل بعد تنقّل
  // لصفحة السلة ما يفتحش الدرج فوقها.
  const setOpenGuarded = (v: boolean) => { if (v && /^\/(ar|en)\/(cart|checkout)\/?$/.test(pathRef.current ?? "")) return; setOpen(v); };
  const [ready, setReady] = useState(false);
  const lastWritten = useRef<string | null>(null);
  useEffect(() => {
    applyLines(parseCart(localStorage.getItem(KEY)));
    setReady(true);
    // مزامنة بين التبويبات: أحدث سلة محفوظة بتتطبق بنفس التحقق، فتبويب
    // قديم ما يكتبش فوق سلة أحدث ولا يعيد سلة بعد checkout في تبويب تاني.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      lastWritten.current = e.newValue;
      applyLines(parseCart(e.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready) return;
    const text = JSON.stringify(lines);
    if (text === lastWritten.current) return;
    lastWritten.current = text;
    try { localStorage.setItem(KEY, text); } catch { /* ممتلئ/ممنوع: السلة تكمل في الذاكرة */ }
  }, [lines, ready]);
  // إعادة تسعير السلة من الكتالوج: أول ما السلة تتحمّل، وكل مرة تتفتح. العرض لو
  // خلص (أو بدأ) والسلة لسه فيها، البنود بترجع لسعر المنتج الحالي بدل ما تفضل
  // على سعر وقت الإضافة — نفس الرقم اللي صفحة المنتج والطلب بيحسبوا بيه.
  const idsKey = lines.filter((l) => !l.bundleId).map((l) => l.variantId).sort().join(",");
  // الباندلز كمان: سعرها ومخزونها بيتحدّثوا من نفس مصدر صفحة الباندل، بدل
  // ما يتجمّدوا وقت الإضافة. باندل/منتج اختفى من الكتالوج بيتعلم «غير
  // متاح» في السلة من غير حذف صامت — حذفه قرار العميل.
  const bundleIdsKey = lines.filter((l) => l.bundleId).map((l) => l.bundleId as string).sort().join(",");
  const wasOpen = useRef(false);
  const repriceFor = useRef("");
  useEffect(() => {
    // إعادة التسعير عند التحميل الأول وعند الانتقال للفتح فقط، مش عند الغلق.
    const justOpened = open && !wasOpen.current;
    wasOpen.current = open;
    if (!ready || (!idsKey && !bundleIdsKey)) return;
    const key = `${idsKey}|${bundleIdsKey}`;
    if (!justOpened && repriceFor.current === key) return;
    repriceFor.current = key;
    let dead = false;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    fetch("/api/cart-prices/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: idsKey ? idsKey.split(",") : [], bundleIds: bundleIdsKey ? bundleIdsKey.split(",") : [] }),
      signal: ctrl.signal,
    })
      .then((r) => r.json().catch(() => null))
      .then((d: { ok?: boolean; prices?: Record<string, number>; bundles?: Record<string, { price: number; max?: number }>; stock?: Record<string, number> } | null) => {
        if (dead || !d) return;
        // ok:false = فشل تحديث صريح من الخادم: بنلوّجه وبنطبّق اللي وصل
        // فعلًا بس، والسلة تفضل على أسعارها الحالية وتعيد المحاولة عند
        // الفتح الجاي — بدل ما الفشل يتقرأ «مفيش تغيير في الأسعار».
        if (d.ok === false) { repriceFor.current = ""; console.error("[dd-cart] price refresh failed; keeping current cart prices"); }
        const prices = d.prices ?? {};
        const bundles = d.bundles ?? {};
        const stock = d.stock ?? {};
        // رد ناجح كامل (ok:true) وسطر مطلوب مش موجود فيه = المنتج/الباندل
        // اتحذف من الكتالوج: يتعلم «غير متاح» (maxQty صفر) من غير حذف،
        // بدل ما العميل يكتشف الرفض عند تأكيد الطلب. ok:false أو سطر
        // دخل السلة أثناء الطلب ما يتعلمش — غيابه مش دليل حذف.
        const complete = d.ok === true;
        const requestedIds = new Set(idsKey ? idsKey.split(",") : []);
        const requestedBundleIds = new Set(bundleIdsKey ? bundleIdsKey.split(",") : []);
        // applyLines عشان linesRef يفضل على أحدث حالة فورًا.
        const prev = linesRef.current;
        {
          let changed = false;
          const next = prev.map((l) => {
            if (l.bundleId) {
              const b = bundles[l.bundleId];
              if (!b || !Number.isFinite(b.price) || b.price < 0) {
                if (complete && requestedBundleIds.has(l.bundleId) && l.maxQty !== 0) { changed = true; return { ...l, maxQty: 0 }; }
                return l;
              }
              const maxQty = Number.isInteger(b.max) && (b.max as number) >= 0 ? Math.min(b.max as number, BUNDLE_QTY_CAP) : (l.maxQty !== undefined ? Math.min(l.maxQty, BUNDLE_QTY_CAP) : undefined);
              // صفر = غير متاح: السطر بيفضل بكمّيته ومتعلّم «غير متاح»،
              // من غير حذف صامت (قرار الحذف للمالك).
              const qty = maxQty && maxQty > 0 ? Math.min(l.qty, maxQty) : l.qty;
              if (b.price === l.price && maxQty === l.maxQty && qty === l.qty) return l;
              changed = true;
              return { ...l, price: b.price, qty, ...(maxQty !== undefined ? { maxQty } : {}) };
            }
            // غايب من الأسعار والمخزون معًا في رد كامل = اتحذف من
            // الكتالوج. غيابه من مصدر واحد بس (سعر بلا مخزون أو العكس)
            // ما يعلّموش غير متاح — بيكمل بالبيانات اللي وصلت.
            if (complete && requestedIds.has(l.variantId) && !(l.variantId in prices) && !(l.variantId in stock)) {
              if (l.maxQty === 0) return l;
              changed = true;
              return { ...l, maxQty: 0 };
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
          if (changed) applyLines(next);
        }
      })
      .catch(() => { repriceFor.current = ""; console.error("[dd-cart] price refresh request failed; keeping current cart prices"); })
      .finally(() => clearTimeout(timer));
    return () => { dead = true; };
  }, [ready, open, idsKey, bundleIdsKey]);
  const v = useMemo<Ctx>(() => ({
    lines, open, setOpen: setOpenGuarded,
    count: lines.reduce((s, l) => s + l.qty, 0),
    // الإجمالي (ومنه الشحن وشريط الشحن المجاني وفحص الكوبون) من غير
    // سطور «غير متاح»: إتمام الطلب مقفول بيها أصلًا، فحسابها كان بيوري
    // العميل أرقام مش هي اللي هيدفعها بعد ما يشيلها، وشريط الشحن ممكن
    // يقول «مجاني» بفضل منتج مش هيتشري. السطر نفسه بيفضل ظاهر بتحذيره.
    subtotal: lines.reduce((s, l) => (l.maxQty === 0 ? s : s + l.qty * l.price), 0),
    add: (l, qty = 1, openDelay = 0) => {
      const ar = !/^\/en(\/|$)/.test(path ?? "");
      // سعر مشوّه (NaN/سالب/ضخم) ما يدخلش السلة: كان بيحوّل المجموع NaN
      // في الجلسة الحالية رغم إن تحميل السلة بيرفضه بعدين.
      if (!Number.isFinite(l.price) || l.price < 0 || l.price > 1000000) {
        showNotice(ar ? "المنتج ده غير متاح للشراء دلوقتي" : "This item can't be bought right now");
        return false;
      }
      const lineCap = l.bundleId ? BUNDLE_QTY_CAP : 20;
      const freshCap = l.maxQty !== undefined && l.maxQty !== null && Number.isFinite(l.maxQty) ? Math.min(lineCap, Math.max(0, Math.floor(l.maxQty))) : undefined;
      const cap = freshCap ?? lineCap;
      const want = Math.max(1, Math.floor(Number.isFinite(qty) ? qty : 1));
      // إضافة متزامنة في تبويب تاني قبل حدث المزامنة: بنبني على أحدث
      // سلة محفوظة بدل نسخة الذاكرة، فإضافة التبويب التاني ما تضيعش.
      let prev = linesRef.current;
      try {
        const stored = parseCart(localStorage.getItem(KEY));
        if (JSON.stringify(stored) !== JSON.stringify(prev) && localStorage.getItem(KEY) !== lastWritten.current) prev = stored;
      } catch { /* تخزين غير متاح: نسخة الذاكرة */ }
      const existing = prev.find((x) => x.variantId === l.variantId);
      // سقف صفر = نفد: الإضافة بتترفض برسالة بدل سطر بكمية صفر يفشل عند
      // الدفع. سطر قائم بيفضل زي ما هو وبيتعلم غير متاح (maxQty صفر) —
      // حذفه قرار العميل/المالك، مش حذف صامت هنا.
      if (cap === 0) {
        if (existing) applyLines(prev.map((x) => x.variantId === l.variantId ? { ...x, maxQty: 0 } : x));
        showNotice(ar ? "المنتج ده نفد من المخزون" : "This item is out of stock");
        return false;
      }
      if (existing) {
        // إعادة الإضافة بتحدّث السعر/الاسم/الصورة وباقي بيانات العرض من
        // الصفحة الحالية، مش الكمية والسقف بس — فالسلة ما تفضلش على اسم
        // أو سعر قديم. السقف الطازج بيكسب على المحفوظ، فإعادة الإضافة
        // بعد ما المخزون يزيد بتفتح السقف بدل ما تفضل قافلة عند الأقل.
        const keep = Math.min(lineCap, freshCap ?? existing.maxQty ?? lineCap);
        applyLines(prev.map((x) => x.variantId === l.variantId ? {
          ...x,
          ...(l.bundleId ? { bundleId: l.bundleId } : {}),
          slug: l.slug, name: l.name, nameAr: l.nameAr, nameEn: l.nameEn, variant: l.variant, price: l.price,
          categoryId: l.categoryId, brand: l.brand,
          ...(l.image ? { image: l.image } : {}),
          maxQty: keep, qty: keep > 0 ? Math.min(keep, x.qty + want) : x.qty,
        } : x));
        // سطر قائم بقى غير متاح (سقف صفر محفوظ ومن غير سقف طازج):
        // الكمية ما زادتش، فبنقول للعميل بدل فتح الدرج كأن الإضافة تمت.
        if (keep === 0) {
          showNotice(ar ? "المنتج ده نفد من المخزون" : "This item is out of stock");
          return false;
        }
        // عند السقف أصلًا الكمية ما زادتش: ما نقولش «اتضاف» ولا نفتح الدرج.
        if (Math.min(keep, existing.qty + want) <= existing.qty) {
          showNotice(ar ? "وصلت لأقصى كمية متاحة من المنتج ده" : "You've reached the maximum available quantity for this item");
          return false;
        }
      } else {
        // حد ٥٠ سطرًا مميزًا (نفس حد التحميل وAPI الطلبات): الزيادة
        // بتترفض هنا برسالة واضحة بدل ما العميل يكتشف عند الدفع إن
        // الطلب مرفوض أو سطور ضاعت بعد إعادة التحميل.
        if (l.bundleId && prev.filter((x) => x.bundleId).length >= BUNDLE_LINES_CAP) {
          showNotice(ar ? "السلة وصلت أقصى عدد باكدجات (٢٠). احذف باكدج الأول عشان تضيف غيره" : "Your cart has the maximum of 20 bundles. Remove one to add another");
          return false;
        }
        if (prev.length >= 50) {
          showNotice(ar ? "السلة وصلت أقصى عدد أصناف (٥٠). احذف صنف الأول عشان تضيف غيره" : "Your cart has the maximum of 50 different items. Remove one to add another");
          return false;
        }
        applyLines([...prev, { ...l, maxQty: cap, qty: Math.min(cap, want) }]);
      }
      if (openDelay > 0) setTimeout(() => setOpenGuarded(true), openDelay); else setOpenGuarded(true);
      return true;
    },
    setQty: (id, q) => applyLines(!Number.isFinite(q) || q <= 0 ? linesRef.current.filter((x) => x.variantId !== id) : linesRef.current.map((x) => x.variantId === id ? { ...x, qty: x.maxQty === 0 ? Math.min(Math.floor(q), x.qty) : Math.min(Math.floor(q), x.bundleId ? BUNDLE_QTY_CAP : 20, x.maxQty ?? (x.bundleId ? BUNDLE_QTY_CAP : 20)) } : x)),
    remove: (id) => applyLines(linesRef.current.filter((x) => x.variantId !== id)),
    clear: () => applyLines([]),
    // بعد نجاح طلب: بنطرح الكميات المرسلة بس، فإضافة دخلت السلة أثناء
    // انتظار الرد (درج/تبويب تاني) ما تتمسحش وهي مش في الطلب.
    clearSent: (sent) => {
      const taken = new Map(sent.map((s) => [s.variantId, s.qty]));
      applyLines(linesRef.current.flatMap((x) => {
        const q = taken.get(x.variantId);
        if (!q) return [x];
        return x.qty > q ? [{ ...x, qty: x.qty - q }] : [];
      }));
    },
  }), [lines, open, onCartPage, path]);
  return (
    <C.Provider value={v}>
      {children}
      {notice && (
        <div role="alert" className="fixed inset-x-0 bottom-24 z-[90] mx-auto w-fit max-w-[90vw] rounded-full bg-neutral-900 px-5 py-3 text-center text-sm font-bold text-white shadow-xl">
          {notice}
        </div>
      )}
    </C.Provider>
  );
}
export const useCart = () => { const c = useContext(C); if (!c) throw new Error("CartProvider missing"); return c; };
