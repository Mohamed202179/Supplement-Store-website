"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { useStoreSettings } from "@/components/SettingsProvider";
import { freeShippingProgress, leftForFreeShipping, shippingFor } from "@/lib/shipping";
import { checkCoupon, couponUnavailable, CouponCheckError } from "@/lib/pricing";
import { localizeStoreError } from "@/lib/errorMessages";
import { useEffect, useRef, useState } from "react";
import ProductImage from "@/components/ProductImage";
import BundleArt from "@/components/BundleArt";
import { cartLineImage, useBundleCollage } from "@/lib/cartImage";
import { cartLineName, cartVariantLabel } from "@/lib/cartVariant";

import { useCatalog } from "@/components/CatalogProvider";
import { money, num } from "@/lib/format";
import { useTr } from "@/components/TextProvider";
import type { Lang } from "@/lib/types";

export default function CartClient() {
  const tr = useTr();
  const lang = (useParams().lang as Lang) || "ar";
  const c = useCart();
  const settings = useStoreSettings();
  const { products } = useCatalog();
  const ar = lang === "ar";
  // كوبون صفحة السلة: نفس فحص الدرج وصفحة الدفع (web_coupon_check)،
  // والكود بيتحفظ للجلسة عشان الدفع يلاقيه. تغيير السلة بيلغي الخصم المعروض.
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);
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
    if (pickedCoupon.current || couponRef.current || c.subtotal <= 0) return;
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
  }, [c.subtotal]);
  useEffect(() => {
    // تغيّر المجموع: الكوبون بيتعاد فحصه على المجموع الجديد بدل مسح صامت،
    // وعند الرفض رسالة واضحة وتصفير علم الالتقاط.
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
  }, [c.subtotal]);
  async function applyCoupon() {
    const code = couponInput.trim();
    // التطبيق اليدوي (حتى الفارغ/المرفوض) يلغي إعادة فحص قديمة معلّقة:
    // نتيجتها ما تحييش كودًا العميل مسحه أو بدّله.
    recheckCode.current = "";
    setCouponMsg("");
    if (!code) { couponSeq.current++; setCoupon(null); try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } return; }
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
    } finally { setChecking(false); }
  }
  // الشحن على الصافي بعد خصم الكوبون، زي حساب قاعدة البيانات بالظبط
  // (قرار المالك 2026-12-29). null = الإعدادات ما وصلتش، فبنقول
  // «يتحسب عند الدفع» بدل ما نعرض رقم من عندنا.
  const net = Math.max(0, c.subtotal - (coupon?.discount ?? 0));
  const buyable = c.lines.some((l) => l.maxQty !== 0);
  const ship = settings.shipping ? (buyable ? shippingFor(net, settings.shipping) : 0) : null;
  const left = settings.shipping ? leftForFreeShipping(net, settings.shipping) : null;
  const pct = settings.shipping ? freeShippingProgress(net, settings.shipping) : 0;
  if (c.lines.length === 0) return (
    <div className="container-x flex flex-col items-center gap-4 py-24 text-neutral-500"><h1 className="text-3xl font-black text-neutral-900">{tr("cart", lang)}</h1><ShoppingBag size={56} /><p className="text-lg font-bold">{tr("emptyCart", lang)}</p><Link prefetch={false} href={`/${lang}/collections/all`} className="btn btn-primary">{tr("continue", lang)}</Link></div>
  );
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-3xl font-black">{tr("cart", lang)}</h1>
      {/* minmax(0,1fr): من غيرها عمود الشبكة بيكبر لأوسع محتوى سطر
          (كمية + Remove + سعر) وبيعدّي شاشة الموبايل في الإنجليزي. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ul className="divide-y rounded-xl border">
          {c.lines.map((l, i) => (
            <li key={l.variantId} className="flex gap-4 p-4">
              {useBundleCollage(l, products) ? (
                <span className="dd-cart-art h-24 w-24 shrink-0"><BundleArt items={useBundleCollage(l, products)!} size="cart" /></span>
              ) : (
                <ProductImage p={{ categoryId: l.categoryId, name: { ar: l.nameAr || l.name, en: l.nameEn || l.name }, brand: l.brand, image: cartLineImage(l, products) }} size="card" sizes="96px" priority={i === 0} className="h-24 w-24 shrink-0 rounded-lg [&>span:not(.img-skel)]:hidden" />
              )}
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div><Link prefetch={false} href={l.bundleId ? `/${lang}/bundles/${l.bundleId}` : `/${lang}/products/${l.slug}`} className="font-bold hover:underline">{cartLineName(l, lang)}</Link><p className="text-sm text-neutral-500"><bdi>{cartVariantLabel(l, products, lang)}</bdi></p></div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center rounded-lg border">
                    <button className="flex min-h-11 min-w-11 items-center justify-center p-2" aria-label={lang === "ar" ? `تقليل كمية ${cartLineName(l, lang)}` : `Decrease quantity of ${cartLineName(l, lang)}`} onClick={() => c.setQty(l.variantId, l.qty - 1)}><Minus size={14} /></button>
                    <span aria-live="polite" aria-label={ar ? `كمية ${cartLineName(l, lang)}: ${num(l.qty, lang)}` : `Quantity of ${cartLineName(l, lang)}: ${l.qty}`} className="w-8 text-center font-bold">{num(l.qty, lang)}</span>
                    <button className="flex min-h-11 min-w-11 items-center justify-center p-2 disabled:cursor-not-allowed disabled:opacity-40" disabled={l.maxQty === 0 || l.qty >= Math.min(l.bundleId ? 10 : 20, l.maxQty ?? (l.bundleId ? 10 : 20))} aria-label={lang === "ar" ? `زيادة كمية ${cartLineName(l, lang)}` : `Increase quantity of ${cartLineName(l, lang)}`} onClick={() => c.setQty(l.variantId, l.qty + 1)}><Plus size={14} /></button>
                  </div>
                  <button className="inline-flex min-h-11 items-center px-1 text-xs underline" aria-label={lang === "ar" ? `إزالة ${cartLineName(l, lang)} من السلة` : `Remove ${cartLineName(l, lang)} from cart`} onClick={() => c.remove(l.variantId)}>{tr("remove", lang)}</button>
                  <b className="shrink-0 whitespace-nowrap">{money(l.qty * l.price, lang)}</b>
                </div>
                {l.maxQty === 0 ? (
                  <p role="alert" className="mt-1 text-xs font-bold text-red-700">{ar ? "غير متاح حاليًا — شيله من السلة أو كلّمنا على واتساب" : "Not available right now — remove it from the cart or message us on WhatsApp"}</p>
                ) : l.qty >= Math.min(l.bundleId ? 10 : 20, l.maxQty ?? (l.bundleId ? 10 : 20)) && (
                  <p aria-live="polite" className="mt-1 text-xs font-bold text-amber-700">{ar ? "وصلت لأقصى كمية متاحة" : "That is the maximum available"}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5">
          {left !== null && (
            <div className="rounded-lg bg-brand-50 p-3 text-sm">
              <p className="font-semibold">{left > 0 ? `${tr("freeShipLeft", lang)} ${money(left, lang)} ${tr("freeShipTail", lang)}` : tr("free", lang) + " " + tr("shippingL", lang)}</p>
              <div role="progressbar" aria-label={ar ? "التقدم نحو الشحن المجاني" : "Progress to free shipping"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="mt-2 h-1.5 overflow-hidden rounded bg-white"><div className="h-full rounded bg-brand-600 transition-all" style={{ width: `${pct}%` }} /></div>
            </div>
          )}
          <div className="flex justify-between"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
          {coupon && <div className="flex justify-between text-green-700"><span>{ar ? "خصم الكوبون" : "Coupon discount"} ({coupon.code})</span><span>−{money(coupon.discount, lang)}</span></div>}
          <div className="flex gap-2">
            <input name="coupon" maxLength={40} autoComplete="off" disabled={checking} aria-label={ar ? "كود الخصم" : "Coupon code"} className="input min-h-11 flex-1 text-sm" value={couponInput} onChange={(e) => { const v = e.target.value.toUpperCase(); setCouponInput(v); if ((coupon && v.trim() !== coupon.code) || (recheckCode.current && v.trim() !== recheckCode.current) || (pendingCoupon.current && v.trim() !== pendingCoupon.current)) { recheckCode.current = ""; pendingCoupon.current = ""; couponSeq.current++; setCoupon(null); pickedCoupon.current = false; try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } setCouponMsg(ar ? "الكوبون اتلغى عشان الكود اتغير، طبّقه تاني" : "Coupon cancelled because the code changed — apply it again"); } }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCoupon(); } }} placeholder={ar ? "كود الخصم" : "Coupon code"} />
            <button type="button" onClick={() => void applyCoupon()} disabled={checking} className="btn btn-outline min-h-11 shrink-0 text-sm">{checking ? "…" : ar ? "تطبيق" : "Apply"}</button>
          </div>
          {couponMsg && <p role={coupon ? "status" : "alert"} className={`text-xs font-bold ${coupon ? "text-green-700" : "text-red-700"}`}>{couponMsg}</p>}
          <div className="flex justify-between"><span>{tr("shippingL", lang)}</span><b>{ship === null ? tr("shipAtCheckout", lang) : ship === 0 ? tr("free", lang) : money(ship, lang)}</b></div>
          <div className="flex justify-between border-t pt-3 text-lg"><b>{tr("total", lang)}</b><b>{money(Math.max(0, c.subtotal - (coupon?.discount ?? 0)) + (ship ?? 0), lang)}</b></div>
          {/* منتج بقى غير متاح: المتابعة للدفع بتقف هنا برسالة، بدل ما
              العميل يملا بيانات التوصيل وبعدين يكتشف إن التأكيد مقفول. */}
          {c.lines.some((l) => l.maxQty === 0) ? (
            <>
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-bold text-red-700">
                {ar ? "في منتج غير متاح في سلتك — شيله الأول عشان تقدر تكمل للدفع." : "An unavailable item is in your cart — remove it first to continue to checkout."}
              </p>
              <button type="button" disabled className="btn btn-primary w-full disabled:cursor-not-allowed disabled:opacity-40">{tr("checkout", lang)}</button>
            </>
          ) : (
            <Link href={`/${lang}/checkout`} className="btn btn-primary w-full">{tr("checkout", lang)}</Link>
          )}
          <Link prefetch={false} href={`/${lang}/collections/all`} className="btn btn-outline w-full">{tr("continue", lang)}</Link>
        </aside>
      </div>
    </div>
  );
}
