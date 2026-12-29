"use client";
import { useState } from "react";
import IntentLink from "@/components/IntentLink";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money, moneyExact, num } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { bundleAvailable, bundleImages, bundleLineStruck, bundlePartMeta, bundlePartsValue, bundleSaving, type SiteBundle } from "@/lib/pricing";
import BundleArt from "@/components/BundleArt";
import VariantImg from "@/components/VariantImg";

// كارت الباكدج بتصميم القالب الجديد (dailydose-storefront):
// صورة الباكدج اللي المالك بيرفعها من شاشة الإدارة هي اللي بتظهر في المساحة الفوقانية،
// ولو مفيش صورة مرفوعة بنعرض صور المنتجات اللي جواه (زي الأول) عشان الكارت مايبقاش فاضي.
// صورة المنتجات اللي جواه، شارة الخصم بالنسبة، اسم الباكدج، صف لكل منتج بسعره،
// والإجمالي جنب السعر القديم المشطوب، وزرار سلة دايرة على الشمال.
// الضغط على الصورة أو الاسم يفتح صفحة الباكدج، وزرار السلة بيضيفه من غير ما يفتح حاجة.
export default function BundleCard({ b, lang, priority = false, prefetch }: { b: SiteBundle; lang: Lang; priority?: boolean; prefetch?: boolean }) {
  const cart = useCart();
  const ar = lang === "ar";
  const name = ar ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const price = Number(b.price);
  const parts = bundlePartsValue(b);
  const saving = bundleSaving(b);
  const pct = parts > 0 ? Math.round((saving / parts) * 100) : 0;
  const left = bundleAvailable(b);
  const out = left <= 0;
  const images = bundleImages(b);
  // صورة واحدة للباكدج (اللي المالك علّمها أساسية أو أول صورة). لو مفيش، بنعرض المنتجات.
  const art = images[0] ?? "";
  const [added, setAdded] = useState(false);
  const inCart = cart.lines.find((l) => l.variantId === `bundle:${b.id}`);
  const cap = Math.min(10, Number.isFinite(left) ? left : inCart?.maxQty ?? 10) // سقف API الطلبات لكمية الباندل;
  const atCap = !out && !!inCart && inCart.qty >= cap;

  const href = `/${lang}/bundles/${b.id}`;

  function add() {
    if (out || atCap) return;
    const ok = cart.add(
      {
        variantId: `bundle:${b.id}`,
        bundleId: b.id,
        slug: "bundle",
        name,
        nameAr: b.name_ar || b.name_en,
        nameEn: b.name_en || b.name_ar,
        variant: b.items.map((i) => `${i.name} × ${i.qty}`).join(" + "),
        price,
        categoryId: "",
        brand: "",
        image: images[0] || (b.items.find((i) => i.image_url)?.image_url ?? ""),
        ...(Number.isFinite(left) ? { maxQty: left } : {}),
      },
      1,
    );
    // «اتضاف» بس لو السلة قبلت فعلًا (سقف أصناف/باكدجات بيرفض بصمت هنا).
    if (ok) { setAdded(true); setTimeout(() => setAdded(false), 1400); }
  }

  return (
    <article className="dd-bc">
      <IntentLink href={href} prefetch={prefetch} className={`dd-bc-visual${art ? " has-art" : ""}`} ariaHidden tabIndex={-1}>
        {saving > 0 && pct > 0 && (
          <span className="dd-bc-badge">{ar ? `وفّر ${num(pct, lang)}٪` : `Save ${pct}%`}</span>
        )}
        {art ? (
          <VariantImg src={art} size="card" sizes="(min-width: 768px) 480px, 100vw" alt="" priority={priority} eager={priority} className="dd-bc-art" />
        ) : (
          <BundleArt items={b.items} priority={priority} />
        )}
        {out && <span className="dd-bc-out">{ar ? "نفد المخزون" : "Sold out"}</span>}
      </IntentLink>

      <div className="dd-bc-body">
        <h3 className="dd-bc-title"><IntentLink href={href} prefetch={prefetch}>{name}</IntentLink></h3>
        {(out || (saving > 0 && pct > 0)) && <span className="sr-only">{out ? (ar ? "نفد المخزون" : "Sold out") : ar ? `وفّر ${num(pct, lang)}٪` : `Save ${pct}%`}</span>}
        <ul className="dd-bc-items">
          {b.items.map((it, idx) => {
            // نفس حساب صفحة الباكدج بالحرف: سعر السطر = سعر المنتج × الكمية،
            // والنوع بعد خصمه = سعر السطر − خصم المنتج اللي في web_bundle_items.
            const line = Number(it.price ?? 0) * Number(it.qty);
            const disc = Math.min(Math.max(Number(it.discount ?? 0) || 0, 0), line);
            const net = Math.max(0, line - disc);
            // اللي بيتشطب هو سعر المنتج الأصلي لو أعلى من سعر السطر، مش سعر السطر.
            const struck = bundleLineStruck(it);
            return (
              <li key={`${it.product_id}-${idx}`}>
                <span className="dd-bc-itemname">{it.name}{bundlePartMeta(it, lang) && <small className="dd-bc-itemmeta" dir="auto"> · {bundlePartMeta(it, lang)}</small>}</span>
                <span className="dd-bc-itemprice">
                  {line > 0 ? (
                    struck > net ? (
                      <>
                        <s className="dd-bc-itemold">{moneyExact(struck, lang)}</s>
                        <b className="dd-bc-itemnet">{moneyExact(net, lang)}</b>
                      </>
                    ) : money(line, lang)
                  ) : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="dd-bc-buy">
          <div className="dd-bc-price">
            <strong>{money(price, lang)}</strong>
            {parts > price && <del>{money(parts, lang)}</del>}
          </div>
          <span aria-live="polite" className="sr-only">{added ? (ar ? `اتضاف باكدج ${name} للسلة` : `${name} bundle added to cart`) : ""}</span>
          <button
            type="button"
            className="dd-bc-cart"
            onClick={add}
            disabled={out || atCap}
            aria-label={out ? (ar ? `باكدج ${name} — نفد المخزون` : `${name} bundle — sold out`) : atCap ? (ar ? `وصلت لأقصى كمية متاحة من باكدج ${name} — موجود في السلة` : `Maximum available of ${name} bundle — already in your cart`) : ar ? `ضيف باكدج ${name} للسلة` : `Add ${name} bundle to cart`}
            title={atCap ? (ar ? "وصلت لأقصى كمية متاحة — موجود في السلة" : "Maximum available — already in your cart") : undefined}
          >
            {added ? <Check size={21} /> : <ShoppingBag size={21} />}
          </button>
        </div>
      </div>
    </article>
  );
}
