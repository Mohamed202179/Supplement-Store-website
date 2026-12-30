"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Minus, Plus, Check, Pencil } from "lucide-react";
import { useCart } from "./CartProvider";
import { useAdminMode } from "./AdminModeProvider";
import { useVariantPick } from "./VariantPick";
import { money, num, t } from "@/lib/format";
import { flavorKey, localizeFlavor, localizeSizeLabel, neutralLabel, pickVariant, sizeOptions, type SizeOption } from "@/lib/variantPick";
import { useTr } from "./TextProvider";
import { flyToCart } from "@/lib/fly";
import type { Lang, Product } from "@/lib/types";

export default function AddToCart({ p, lang }: { p: Product; lang: Lang }) {
  const tr = useTr();
  const cart = useCart();
  const { editMode } = useAdminMode();
  const ar = lang === "ar";
  // الاختيار بالنوع نفسه مش بالنكهة والمقاس: النوع اللي نكهته فاضية كان مالوش
  // زرار خالص (فمينفعش يتشترى)، دلوقتي ليه زرار باسم محايد وبيتحدد عادي.
  const chosen = pickVariant(p);
  // مفاتيح النكهات الموجودة، ومنها مفتاح فاضي للنوع اللي بلا نكهة.
  const flavorKeys = Array.from(new Set(p.variants.map((v) => flavorKey(v))));
  const showFlavorRow = flavorKeys.length > 1 || (flavorKeys.length === 1 && flavorKeys[0] !== "");
  // المقاس ممكن يكون فاضي في الكتالوج، فمش بنعرضه كزر فاضي لو في مقاسات حقيقية.
  // العرض مطبّع والمكرر الوهمي («3kg»/«3 kg» بنفس السعر) اختيار واحد.
  const sizes = sizeOptions(p);
  // منتج من غير أي نوع (بيانات ناقصة) لسه بيعرض الصفحة: السعر من المنتج نفسه والشراء مقفول.
  const [variantId, setVariantId] = useState(chosen?.id ?? p.variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [stuck, setStuck] = useState(false);
  // شريط الشراء الثابت بيتركّب في body عن طريق portal: جوه الصفحة هو بيقع جوه
  // عنصر عليه animation فيها transform (page-in في app/[lang]/template.tsx)،
  // والـposition: fixed بيتحسب بالنسبة للعنصر ده مش للشاشة — فكان بيطلع في نص
  // الصفحة ويغطي عنوان «الفوائد». في body مفيش أب بيحسبه، فبيلزق في الآخر صح.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const main = useRef<HTMLDivElement>(null);
  const v = p.variants.find((x) => x.id === variantId) ?? chosen ?? null;
  const out = !v || v.stock <= 0;
  // النوع ده في السلة أصلًا عند سقف مخزونه: زرار الإضافة ما يقولش «اتضاف»
  // والكمية ما زادتش — بيتعطل وبيقول السبب.
  const inCartQty = v ? cart.lines.find((l) => l.variantId === v.id)?.qty ?? 0 : 0;
  const atCap = !out && !!v && inCartQty >= Math.min(20, v.stock);
  // سقف المختار = المتاح ناقص اللي في السلة أصلًا، فالإضافة ما تتقصش بصمت.
  const maxSelectable = v ? Math.max(0, Math.min(20, v.stock) - inCartQty) : 0;
  // اختيار المقاس الحالي بعد الدمج، وتسميته المطبّعة للعنوان وشريط الشراء.
  const currentSize = sizes.find((o) => o.raws.includes(v?.size ?? "")) ?? null;
  const sizeLabel = localizeSizeLabel(currentSize?.label ?? sizes[0]?.label ?? "", lang);

  // كارت نوع واحد في «كل المنتجات» بيفتح الصفحة بـ?v=: بنبدأ على نفس النوع
  // اللي الكارت كان بيعرضه (نفس الصورة والسعر). الاختيار اليدوي بعد كده زي ما هو.
  // layout effect: اختيار نوع الكارت بيتحسم قبل أول رسم مرئي، من غير
  // لحظة سعر/صورة نوع تاني وبعدين تبديل.
  const variantReady = useRef(false);
  useLayoutEffect(() => {
    try {
      const wanted = new URLSearchParams(window.location.search).get("v");
      if (wanted && p.variants.some((x) => x.id === wanted)) setVariantId(wanted);
    } catch { /* من غير رابط: النوع الافتراضي زي ما كان */ }
    variantReady.current = true;
  }, [p.variants]);
  // الرابط بيتبع النوع المختار: نسخ/مشاركة/تحديث ما يفتحش نوعًا تاني
  // بسعر وصورة مختلفين. replaceState بس، من غير navigation ولا refetch،
  // وقيمة v غلط بتتنضف بدل ما تفضل في الرابط.
  useEffect(() => {
    if (!variantReady.current || !v) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("v") !== v.id) {
        url.searchParams.set("v", v.id);
        window.history.replaceState(window.history.state, "", url.toString());
      }
    } catch { /* رابط غير قابل للكتابة: الاختيار نفسه شغال */ }
  }, [v?.id]);

  // بنبلّغ الجاليري بالنوع المختار، عشان يعرض صور النوع ده لو ليه صور.
  const { set: setVariantPick } = useVariantPick();
  useEffect(() => { setVariantPick(v?.id ?? ""); }, [v?.id, setVariantPick]);
  // تبديل النوع لنوع مخزونه أقل بيقصّ الكمية المختارة على المتاح، بدل ما
  // تفضل فوق الحد وقابلة للإضافة وترفض عند تأكيد الطلب.
  useEffect(() => { if (maxSelectable > 0) setQty((q) => Math.min(q, maxSelectable)); }, [v?.id, maxSelectable]);

  useEffect(() => {
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const el = main.current; if (el) setStuck(el.getBoundingClientRect().bottom < 0); }); };
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", f); };
  }, []);

  const add = (e?: React.MouseEvent<HTMLElement>) => {
    if (!v || out || atCap) return;
    const delay = flyToCart((e?.currentTarget as HTMLElement) ?? null);
    const ok = cart.add({ variantId: v.id, slug: p.slug, name: t(p.name, lang), variant: [v.flavor ? localizeFlavor(t(v.flavor, lang), lang) : (p.variants.length > 1 ? neutralLabel(lang) : ""), localizeSizeLabel(v.size, lang)].filter(Boolean).join(" / "), price: v.price, maxQty: v.stock, categoryId: p.categoryId, brand: p.brand, image: p.variantImages?.[v.id]?.[0] ?? p.image }, qty, delay ? delay - 150 : 0);
    if (ok) { setAdded(true); setTimeout(() => setAdded(false), 1500); }
  };
  // اختيار نكهة: بنروح لأقرب نوع بالمفتاح ده وبنحافظ على المقاس المختار لو موجود.
  const pickFlavor = (k: string) => {
    const cands = p.variants.filter((x) => flavorKey(x) === k);
    if (!cands.length) return;
    const sameSize = cands.find((x) => x.size === (v?.size ?? ""));
    const next = sameSize ?? cands.find((x) => x.stock > 0) ?? cands[0];
    setVariantId(next.id);
  };
  // اختيار مقاس: بنحافظ على النكهة المختارة. المقاس المدموج من صيغتين
  // («3kg»/«3 kg») بيروح لأرخص نوع متاح منهم بنفس النكهة.
  const pickSize = (s: SizeOption) => {
    // المقاس مش موجود بالنكهة الحالية: بنروح لأرخص نوع متاح بالمقاس ده
    // (العميل اختار المقاس صراحة) بدل ضغطة ساكتة ما بتعملش حاجة.
    const sameFlavor = p.variants.filter((x) => s.raws.includes(x.size) && flavorKey(x) === flavorKey(v));
    const cands = sameFlavor.length ? sameFlavor : p.variants.filter((x) => s.raws.includes(x.size));
    if (!cands.length) return;
    const pool = cands.filter((x) => x.stock > 0);
    const use = pool.length ? pool : cands;
    const next = use.reduce((a, x) => (x.price < a.price ? x : a), use[0]);
    setVariantId(next.id);
  };
  const flavorLabelOf = (k: string) => {
    const f = p.variants.find((x) => flavorKey(x) === k)?.flavor;
    return f ? localizeFlavor(t(f, lang), lang) : neutralLabel(lang);
  };
  // «نفدت» على زرار نكهة/مقاس معناها مفيش أي نوع منها متاح خالص:
  // نكهة متاحة بمقاس تاني كانت بتتعلّم مشطوبة «نفدت» وهي قابلة للشراء
  // والضغط عليها بيختار النوع المتاح فعلًا.
  const flavorAvailable = (k: string) => p.variants.some((x) => flavorKey(x) === k && x.stock > 0);

  return (
    <>
      <div className="space-y-5">
        {/* منطقة حية واحدة لتبديل النوع (سعر + مخزون) بدل إعلانين ورا بعض. */}
        <p aria-live="polite" className="sr-only">{`${money(v?.price ?? p.price, lang)} — ${out ? tr("outOfStock", lang) : v && v.stock <= 2 ? tr("lowStock", lang) : tr("inStock", lang)}`}</p>
        <div className="flex items-baseline gap-3">
          <span className="dd-price text-3xl font-black">{money(v?.price ?? p.price, lang)}</span>
          {(() => {
            // السعر المشطوب والشارة من النوع اللي العميل واقف عليه، مش من سعر المنتج
            // كوحدة: العرض ممكن يكون على نوع مش الأرخص (Big man creatine: الأرخص ٤٠٠
            // من غير عرض). لو النوع نفسه مش عليه عرض، بنرجع لسعر المنتج بس لما يكون
            // هو الأرخص المعروض — عشان ما نعرضش شطب لسعر مش بتاع النوع ده.
            const now = v?.price ?? p.price;
            const was = v?.compareAt ?? (v && v.price === p.price ? p.compareAt : undefined);
            if (!was || was <= now) return null;
            return (
              <>
                <span className="dd-price-old text-lg text-neutral-500 line-through">{money(was, lang)}</span>
                <span className="dd-save-chip" dir="ltr">−{num(Math.round((1 - now / was) * 100), lang)}{lang === "ar" ? "٪" : "%"}</span>
              </>
            );
          })()}
        </div>
        {showFlavorRow && (
          <div>
            <p className="mb-2 text-sm font-bold">{tr("flavor", lang).trim()}: <span className="font-normal text-neutral-600">{flavorLabelOf(flavorKey(v))}</span></p>
            <div className="flex flex-wrap gap-2">
              {flavorKeys.map((k) => {
                const flavorOut = !flavorAvailable(k);
                return <button key={k || "__none"} aria-pressed={flavorKey(v) === k} aria-label={flavorOut ? `${flavorLabelOf(k)} — ${ar ? "نفدت" : "out of stock"}` : undefined} onClick={() => pickFlavor(k)} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold transition duration-200 active:scale-90 ${flavorKey(v) === k ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600" : "border-neutral-300"} ${flavorOut ? "text-neutral-600 line-through" : ""}`}>{flavorLabelOf(k)}</button>;
              })}
            </div>
          </div>
        )}
        {sizes.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-bold">{tr("size", lang).trim()}: <span className="font-normal text-neutral-600" dir="ltr">{sizeLabel}</span></p>
            {/* حجم واحد بس: سطر «الحجم: …» فوق كفاية (الحجم ظاهر دايمًا)،
                والـchip كان تكرار لنفس النص من غير اختيار. مع أكتر من
                حجم الـchips اختيار فعلي وبتفضل زي ما هي. */}
            {sizes.length > 1 && (
              <div className="flex flex-wrap gap-2">{sizes.map((s) => {
                const sizeOut = !p.variants.some((x) => s.raws.includes(x.size) && x.stock > 0);
                return <button key={s.key} onClick={() => pickSize(s)} dir="ltr" aria-pressed={currentSize?.key === s.key} aria-label={sizeOut ? `${localizeSizeLabel(s.label, lang)} — ${ar ? "نفد" : "out of stock"}` : undefined} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold transition duration-200 active:scale-90 ${currentSize?.key === s.key ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600" : "border-neutral-300"} ${sizeOut ? "text-neutral-600 line-through" : ""}`}>{localizeSizeLabel(s.label, lang)}</button>;
              })}</div>
            )}
          </div>
        )}
        <p className={`text-sm font-bold ${out ? "text-red-600" : v && v.stock <= 2 ? "text-amber-700" : "text-green-700"}`}>{out ? tr("outOfStock", lang) : v && v.stock <= 2 ? tr("lowStock", lang) : tr("inStock", lang)}</p>
        <div ref={main} className="flex gap-3">
          {editMode ? (
            <Link href={`/${lang}/admin/products?variant=${v?.id ?? ""}`} className="btn btn-primary flex-1">
              <Pencil size={16} className="inline align-[-3px]" /> {ar ? "تعديل المنتج" : "Edit this product"}
            </Link>
          ) : (
            <>
              <div className="flex items-center rounded-lg border">
                <button className="min-h-11 min-w-11 p-3 disabled:opacity-40" disabled={out || qty <= 1} aria-label={ar ? "تقليل الكمية" : "Decrease quantity"} onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
                <span key={qty} aria-hidden="true" className="badge-pop w-8 text-center font-bold">{num(qty, lang)}</span><span aria-live="polite" className="sr-only">{ar ? `الكمية ${num(qty, lang)}` : `Quantity ${qty}`}</span>
                <button className="min-h-11 min-w-11 p-3 disabled:opacity-40" disabled={out || qty >= maxSelectable} aria-label={ar ? "زيادة الكمية" : "Increase quantity"} onClick={() => setQty(Math.min(maxSelectable, qty + 1))}><Plus size={16} /></button>
              </div>
              <button disabled={out || atCap} onClick={(e) => add(e)} className="btn btn-primary flex-1 disabled:bg-neutral-300 disabled:text-neutral-500">{added ? <><span className="check-pop inline-flex"><Check size={18} /></span><span className="sr-only">{ar ? "اتضاف للسلة" : "Added to cart"}</span></> : out ? tr("outOfStock", lang) : atCap ? (ar ? "أقصى كمية في السلة" : "Max in cart") : tr("addToCart", lang)}</button>
            </>
          )}
        </div>
        {!editMode && !out && v && (atCap || qty >= maxSelectable) && (
          // زرار الزيادة معطل عند آخر كمية متاحة — سطر بيقول السبب بدل
          // ما العميل يدوس على زرار ساكت (مخزون ١ كان بيبان عطل).
          <p className="text-xs font-bold text-amber-700">
            {v.stock <= 1
              ? (ar ? "آخر قطعة متاحة من النوع ده." : "Last one available of this option.")
              : v.stock === 2
                ? (ar ? "وصلت لأقصى كمية متاحة: قطعتين بس." : "That is all that is available: only 2 left.")
                : (ar ? `وصلت لأقصى كمية متاحة: ${num(Math.min(20, v.stock), lang)}.` : `That is the maximum available: ${Math.min(20, v.stock)}.`)}
          </p>
        )}
        {editMode && <p className="text-xs text-amber-800">{ar ? "أنت في وضع التعديل، الشراء مقفول. من الشريط اللي تحت تقدر تعاين الموقع كعميل." : "You are in edit mode, buying is off. Use the bar below to preview as a customer."}</p>}
      </div>
      {/* Sticky buy bar on mobile, shown once the main buy box scrolls out of view.
          In a portal on body so a transformed ancestor cannot capture the fixed position. */}
      {mounted && !editMode && createPortal(
        <div aria-hidden={!stuck} className={`dd-buybar fixed inset-x-0 bottom-0 z-30 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t bg-white p-3 shadow-[0_-4px_16px_rgba(0,0,0,.1)] transition duration-500 ease-out md:hidden ${stuck ? "translate-y-0" : "pointer-events-none translate-y-[calc(100%+140px)]"}`}>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{t(p.name, lang)}</p><p className="text-sm font-black">{money(v?.price ?? p.price, lang)}{sizeLabel && <span className="font-semibold text-neutral-500" dir="ltr"> · {sizeLabel}</span>}</p></div>
            <button tabIndex={stuck ? 0 : -1} disabled={out || atCap} onClick={(e) => add(e)} className="btn btn-primary shrink-0 disabled:bg-neutral-300 disabled:text-neutral-600 disabled:opacity-100">{out ? tr("outOfStock", lang) : atCap ? (ar ? "أقصى كمية في السلة" : "Max in cart") : tr("addToCart", lang)}</button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
