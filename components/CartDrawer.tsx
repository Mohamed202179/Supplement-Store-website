"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useExit } from "./useExit";
import { X, Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import BundleArt from "@/components/BundleArt";
import { cartLineImage, useBundleCollage } from "@/lib/cartImage";
import { cartLineName, cartVariantLabel } from "@/lib/cartVariant";
import { useStoreSettings } from "./SettingsProvider";
import { freeShippingProgress, leftForFreeShipping, shippingFor } from "@/lib/shipping";
import { useCatalog } from "./CatalogProvider";
import { useAdminMode } from "./AdminModeProvider";
import ProductImage from "./ProductImage";
import { money, num } from "@/lib/format";
import { useTr } from "./TextProvider";
import { checkCoupon, couponUnavailable, CouponCheckError } from "@/lib/pricing";
import { trapTab } from "./useFocusTrap";
import { localizeStoreError } from "@/lib/errorMessages";
import type { Lang } from "@/lib/types";

export default function CartDrawer({ lang }: { lang: Lang }) {
  const tr = useTr();
  const router = useRouter();
  const c = useCart();
  const settings = useStoreSettings();
  const { products } = useCatalog();
  const { editMode } = useAdminMode();
  // السلة القديمة اتخزنت من غير صورة، فبندور على المنتج بالـ slug.
  const imageOf = (l: { slug: string; image?: string; bundleId?: string; variant: string }) => cartLineImage(l, products);
  const m = useExit(c.open, 300);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement | null>(null);

  const ar = lang === "ar";
  // كوبون الدرج: نفس فحص صفحة الدفع (web_coupon_check)، والكود بيتحفظ
  // للجلسة عشان صفحة الدفع تلاقيه مطبق. الخصم المعروض هنا تقديري بنفس
  // حساب السيرفر، والتأكيد النهائي عند إنشاء الطلب زي ما هو.
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  const couponRef = useRef<typeof coupon>(null);
  couponRef.current = coupon;
  const subtotalRef = useRef(c.subtotal);
  subtotalRef.current = c.subtotal;
  // تغيير السلة بعد تطبيق كوبون هنا بيلغيه برسالة واضحة. من غير كوبون محلي
  // ما بنلمسش كود الجلسة: فتح صفحة السلة بعد الدرج كان بيمسحه عند التركيب
  // فالكوبون يضيع قبل الدفع.

  // كوبون اتطبق في شاشة تانية (درج/سلة/دفع) بيتلقط هنا ويتفحص على مجموع
  // السلة الحالي، فالخصم ما يختفيش من العرض لما العميل يتنقل بين الشاشات.
  const pickedCoupon = useRef(false);
  const couponSeq = useRef(0);
  const pendingCoupon = useRef(""); // كوبون ملتقط من الجلسة وفحصه جارٍ: تعديل الخانة يلغيه
  const recheckCode = useRef("");
  useEffect(() => {
    if (c.open === false || pickedCoupon.current || couponRef.current || c.subtotal <= 0) return;
    let code = "";
    try { code = sessionStorage.getItem("dd-coupon") || ""; } catch { /* ignore */ }
    if (!code) return;
    pickedCoupon.current = true;
    pendingCoupon.current = code;
    setCouponInput(code);
    const seq = ++couponSeq.current;
    const subtotalAtStart = c.subtotal;
    checkCoupon(code, subtotalAtStart)
      .then((r) => {
        if (couponSeq.current !== seq) return;
        if (subtotalRef.current !== subtotalAtStart) { pickedCoupon.current = false; return; }
        setCoupon(r);
        setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
      })
      .catch((e: any) => {
        if (couponSeq.current !== seq) return;
        // عطل عابر: الكود المحفوظ يفضل ويتعاد فحصه، الرفض الصريح بس بيمسحه.
        if (couponUnavailable(e)) pickedCoupon.current = false;
        else try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
        setCoupon(null);
        setCouponMsg(localizeStoreError(e?.message, lang, "coupon"));
      })
      .finally(() => { if (pendingCoupon.current === code) pendingCoupon.current = ""; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.subtotal, c.open]);
  useEffect(() => {
    // تغيّر المجموع: الكوبون بيتعاد فحصه على المجموع الجديد بدل مسح صامت،
    // وعند الرفض رسالة واضحة وتصفير علم الالتقاط.
    // الدرج مقفول: ما نعيدش فحص الكوبون في الخلفية مع كل تغير مجموع،
    // checkout بيفحصه بنفسه والكود محفوظ في الجلسة (continue20).
    if (!c.open) return;
    const applied = couponRef.current ?? (recheckCode.current ? { code: recheckCode.current } : null);
    if (!applied) return;
    recheckCode.current = applied.code;
    // إفراغ السلة مؤقتًا ما يمسحش الكوبون: فحصه على مجموع صفر بيترفض
    // لحد أدنى فيتمسح من الجلسة بصمت وما يرجعش عند إعادة الإضافة.
    // الخصم بيختفي من العرض بس، والكود يفضل لفحصه عند عودة منتجات.
    if (c.subtotal <= 0) {
      couponSeq.current++;
      pickedCoupon.current = true;
      setCoupon(null);
      setCouponMsg("");
      return;
    }
    const seq = ++couponSeq.current;
    const subtotalAtStart = c.subtotal;
    setCoupon(null);
    setCouponMsg(ar ? "السلة اتغيرت، بنعيد فحص الكوبون" : "Cart changed — rechecking the coupon");
    checkCoupon(applied.code, subtotalAtStart)
      .then((r) => {
        if (couponSeq.current !== seq || subtotalRef.current !== subtotalAtStart) return;
        recheckCode.current = "";
        setCoupon(r);
        setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
      })
      .catch((e: any) => {
        if (couponSeq.current !== seq) return;
        recheckCode.current = "";
        pickedCoupon.current = false;
        if (!couponUnavailable(e)) try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
        setCoupon(null);
        setCouponMsg(localizeStoreError(e?.message, lang, "coupon"));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.subtotal, c.open]);
  async function applyCoupon() {
    const code = couponInput.trim();
    // التطبيق اليدوي (حتى الفارغ/المرفوض) يلغي إعادة فحص قديمة معلّقة:
    // نتيجتها ما تحييش كودًا العميل مسحه أو بدّله.
    recheckCode.current = "";
    setCouponMsg("");
    if (!code) { couponSeq.current++; setCoupon(null); try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } return; }
    if (checkingRef.current) return; // Enter مرتين بسرعة: فحص واحد بس (continue20)
    checkingRef.current = true;
    setChecking(true);
    const seq = ++couponSeq.current;
    const subtotalAtStart = c.subtotal;
    try {
      const r = await Promise.race([
        checkCoupon(code, c.subtotal),
        new Promise<never>((_, reject) => setTimeout(() => reject(new CouponCheckError("unavailable", ar ? "التحقق من الكوبون أخد وقت طويل، جرّب تاني" : "Coupon check timed out, try again")), 8000)),
      ]);
      if (couponSeq.current !== seq) return; // فحص أحدث بدأ: نتيجته هي اللي تثبت
      if (subtotalRef.current !== subtotalAtStart) { setCouponMsg(ar ? "السلة اتغيرت أثناء فحص الكوبون، طبّقه تاني" : "Cart changed while checking the coupon — apply it again"); return; } // السلة اتغيرت أثناء الفحص: نتيجة قديمة ما تثبّتش
      setCoupon(r);
      try { sessionStorage.setItem("dd-coupon", r.code); } catch { /* ignore */ }
      setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
    } catch (e: any) {
      if (couponSeq.current !== seq) return;
      setCoupon(null);
      if (!couponUnavailable(e)) try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
      setCouponMsg(localizeStoreError(e?.message, lang, "coupon"));
    } finally { checkingRef.current = false; setChecking(false); }
  }
  useEffect(() => { if (!c.open) pickedCoupon.current = false; }, [c.open]);
  // الحد والنسبة من نفس الإعدادات اللي صفحة الدفع بتحسب بيها.
  // الشحن على الصافي بعد خصم الكوبون، زي حساب قاعدة البيانات (2026-12-29).
  const net = Math.max(0, c.subtotal - (coupon?.discount ?? 0));
  // النسبة مباشرة زي صفحة السلة: قبل كده كانت state بتتظبط بعد ٢٥٠ms
  // وانتقال .9s، فالشريط كان بيبان صفر لحظة فتح الدرج رغم إن صفحة
  // السلة وارّية النسبة الصح لنفس السلة. حركة النمو عند الفتح من CSS
  // (.ship-fill) والقيمة/aria صح من أول لحظة.
  const pct = settings.shipping ? freeShippingProgress(net, settings.shipping) : 0;
  useEffect(() => {
    if (!c.open) return;
    // التركيز يدخل درج السلة عند الفتح ويرجع لمكانه عند القفل.
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const trap = trapTab(drawerRef);
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") c.setOpen(false); trap(e); };
    window.addEventListener("keydown", f);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener("keydown", f); prevFocus?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.open]);
  if (!m.mounted) return null;
  // null = الإعدادات ما وصلتش: مش بنعرض شريط ولا رقم مخترع.
  const left = settings.shipping ? leftForFreeShipping(net, settings.shipping) : null;
  // سلة كل سطورها «غير متاح»: مفيش حاجة هتتشري، فالشحن صفر مش الثابت.
  const buyable = c.lines.some((l) => l.maxQty !== 0);
  const ship = settings.shipping ? (buyable ? shippingFor(net, settings.shipping) : 0) : null;
  const rtl = lang === "ar";
  return (
    <div className="fixed inset-0 z-[70] overflow-hidden">
      <div className={`absolute inset-0 bg-black/50 ${m.closing ? "fade-out" : "fade-in"}`} onClick={() => c.setOpen(false)} />
      <aside ref={(el) => { drawerRef.current = el; if (el) (el as HTMLElement & { inert: boolean }).inert = m.closing; }} role="dialog" aria-modal="true" aria-hidden={m.closing || undefined} aria-label={tr("cart", lang)} className={`${m.closing ? "drawer-out" : "drawer"} absolute inset-y-0 end-0 flex w-full max-w-md flex-col bg-white shadow-2xl`} style={{ ["--from" as string]: rtl ? "-105%" : "105%" }}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-lg font-extrabold">{tr("cart", lang)} ({num(c.count, lang)})</h2>
          <button ref={closeRef} aria-label={lang === "ar" ? "إغلاق السلة" : "Close cart"} className="flex min-h-11 min-w-11 items-center justify-center p-2" onClick={() => c.setOpen(false)}><X /></button>
        </div>
        {c.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-neutral-500">
            <span className="float-a"><ShoppingBag size={48} /></span><p>{tr("emptyCart", lang)}</p>
            <button className="btn btn-primary" onClick={() => c.setOpen(false)}>{tr("continue", lang)}</button>
          </div>
        ) : (
          <>
            {left !== null && (
              <div className="border-b bg-brand-50 px-4 py-3 text-sm">
                <p className="font-semibold">{left > 0 ? `${tr("freeShipLeft", lang)} ${money(left, lang)} ${tr("freeShipTail", lang)}` : "🎉 " + tr("free", lang) + " " + tr("shippingL", lang)}</p>
                <div role="progressbar" aria-label={ar ? "التقدم نحو الشحن المجاني" : "Progress to free shipping"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="mt-2 h-1.5 overflow-hidden rounded bg-white"><div className="ship-fill h-full rounded bg-brand-600" style={{ width: `${pct}%`, ["--ship-pct" as string]: `${pct}%` }} /></div>
              </div>
            )}
            <ul className="flex-1 divide-y overflow-y-auto px-4">
              {c.lines.map((l, i) => (
                <li key={l.variantId} className="item-in flex gap-3 py-4">
                  {useBundleCollage(l, products) ? (
                    <span className="dd-cart-art h-20 w-20 shrink-0"><BundleArt items={useBundleCollage(l, products)!} size="cart" /></span>
                  ) : (
                    <ProductImage p={{ categoryId: l.categoryId, name: { ar: l.nameAr || l.name, en: l.nameEn || l.name }, brand: l.brand, image: imageOf(l) }} size="card" sizes="80px" priority={i === 0} className="h-20 w-20 shrink-0 rounded-lg [&>span:not(.img-skel)]:hidden" />
                  )}
                  <div className="min-w-0 flex-1 text-sm">
                    <Link prefetch={false} href={l.bundleId ? `/${lang}/bundles/${l.bundleId}` : `/${lang}/products/${l.slug}`} onClick={() => c.setOpen(false)} className="font-bold hover:underline">{cartLineName(l, lang)}</Link>
                    <p className="text-neutral-500"><bdi>{cartVariantLabel(l, products, lang)}</bdi></p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border">
                        <button className="flex min-h-11 min-w-11 items-center justify-center p-2.5" aria-label={lang === "ar" ? `تقليل كمية ${cartLineName(l, lang)}` : `Decrease quantity of ${cartLineName(l, lang)}`} onClick={() => c.setQty(l.variantId, l.qty - 1)}><Minus size={14} /></button>
                        <span key={l.qty} aria-hidden="true" className="badge-pop w-6 text-center font-bold">{num(l.qty, lang)}</span><span aria-live="polite" className="sr-only">{ar ? `كمية ${cartLineName(l, lang)}: ${num(l.qty, lang)}` : `Quantity of ${cartLineName(l, lang)}: ${l.qty}`}</span>
                        <button className="flex min-h-11 min-w-11 items-center justify-center p-2.5 disabled:cursor-not-allowed disabled:opacity-40" disabled={l.maxQty === 0 || l.qty >= Math.min(l.bundleId ? 10 : 20, l.maxQty ?? (l.bundleId ? 10 : 20))} aria-label={lang === "ar" ? `زيادة كمية ${cartLineName(l, lang)}` : `Increase quantity of ${cartLineName(l, lang)}`} onClick={() => c.setQty(l.variantId, l.qty + 1)}><Plus size={14} /></button>
                      </div>
                      <span key={l.price * l.qty} className="badge-pop shrink-0 whitespace-nowrap font-extrabold">{money(l.price * l.qty, lang)}</span>
                    </div>
                    {l.maxQty === 0 ? (
                      <p role="alert" className="mt-1 text-xs font-bold text-red-700">{ar ? "غير متاح حاليًا — شيله من السلة أو كلّمنا على واتساب" : "Not available right now — remove it from the cart or message us on WhatsApp"}</p>
                    ) : l.qty >= Math.min(l.bundleId ? 10 : 20, l.maxQty ?? (l.bundleId ? 10 : 20)) && (
                      <p aria-live="polite" className="mt-1 text-xs font-bold text-amber-700">{ar ? "وصلت لأقصى كمية متاحة" : "That is the maximum available"}</p>
                    )}
                    <button className="mt-1 inline-flex min-h-11 items-center px-1 text-xs text-neutral-500 underline" aria-label={lang === "ar" ? `إزالة ${cartLineName(l, lang)} من السلة` : `Remove ${cartLineName(l, lang)} from cart`} data-cart-remove onClick={() => { c.remove(l.variantId); requestAnimationFrame(() => { const btns = drawerRef.current?.querySelectorAll<HTMLElement>("[data-cart-remove]"); (btns?.[Math.min(i, (btns?.length ?? 1) - 1)] ?? closeRef.current)?.focus(); }); }}>{tr("remove", lang)}</button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t p-4">
              <div className="flex justify-between text-sm"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
              <div className="flex justify-between text-sm text-neutral-500"><span>{tr("shippingL", lang)}</span><span>{ship === null ? tr("shipAtCheckout", lang) : ship === 0 ? tr("free", lang) : money(ship, lang)}</span></div>
              {coupon && <div className="flex justify-between text-sm text-green-700"><span>{ar ? "خصم الكوبون" : "Coupon discount"} ({coupon.code})</span><span>−{money(coupon.discount, lang)}</span></div>}
              <div className="flex gap-2">
                <input name="coupon" maxLength={40} autoComplete="off" disabled={checking} aria-label={ar ? "كود الخصم" : "Coupon code"} className="input min-h-11 flex-1 text-sm" value={couponInput} onChange={(e) => { const v = e.target.value.toUpperCase(); setCouponInput(v); if ((coupon && v.trim() !== coupon.code) || (recheckCode.current && v.trim() !== recheckCode.current) || (pendingCoupon.current && v.trim() !== pendingCoupon.current)) { recheckCode.current = ""; pendingCoupon.current = ""; couponSeq.current++; setCoupon(null); pickedCoupon.current = false; try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } setCouponMsg(ar ? "الكوبون اتلغى عشان الكود اتغير، طبّقه تاني" : "Coupon cancelled because the code changed — apply it again"); } }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCoupon(); } }} placeholder={ar ? "كود الخصم" : "Coupon code"} />
                <button type="button" onClick={() => void applyCoupon()} disabled={checking} className="btn btn-outline shrink-0 min-h-11 text-sm">{checking ? "…" : ar ? "تطبيق" : "Apply"}</button>
              </div>
              {couponMsg && <p role={coupon ? "status" : "alert"} className={`text-xs font-bold ${coupon ? "text-green-700" : "text-red-700"}`}>{couponMsg}</p>}
              {ship !== null && <div className="flex justify-between border-t pt-3 text-base"><b>{tr("total", lang)}</b><b>{money(Math.max(0, c.subtotal - (coupon?.discount ?? 0)) + ship, lang)}</b></div>}
              {editMode ? (
                <p className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  {rtl ? "أنت في وضع التعديل، الشراء مقفول. من الشريط اللي تحت اضغط عرض كالعميل لو عايز تجرب الشراء." : "You are in edit mode, buying is off. Use Preview as customer in the bar below to try a purchase."}
                </p>
              ) : c.lines.some((l) => l.maxQty === 0) ? (
                <>
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-bold text-red-700">
                    {ar ? "في منتج غير متاح في سلتك — شيله الأول عشان تقدر تكمل للدفع." : "An unavailable item is in your cart — remove it first to continue to checkout."}
                  </p>
                  <button type="button" disabled className="btn btn-primary w-full disabled:cursor-not-allowed disabled:opacity-40">{tr("checkout", lang)}</button>
                </>
              ) : (
                <Link href={`/${lang}/checkout`} onClick={() => c.setOpen(false)} className="btn btn-primary w-full">{tr("checkout", lang)}</Link>
              )}
              {/* «عرض السلة» ينقّل فعلًا لصفحة السلة: التنقّل صريح هنا،
                  مش معتمد على قفل الدرج وبس (فحص 2026-12-27: الدرج قفل
                  والصفحة ما اتحركتش). الرابط نفسه سليم للي يفتحه في تاب. */}
              <Link href={`/${lang}/cart/`} onClick={(e) => { e.preventDefault(); c.setOpen(false); router.push(`/${lang}/cart/`); }} className="btn btn-outline w-full">{tr("cart", lang)}</Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
