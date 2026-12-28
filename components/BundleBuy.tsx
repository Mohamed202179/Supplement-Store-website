"use client";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money, num } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { bundleImages, type SiteBundle } from "@/lib/pricing";

// زرار «ضيف الباندل للسلة» في صفحة الباندل. بيضيف الباندل كسطر واحد في السلة،
// والسيرفر هو اللي بيفكّه لمكوّناته وقت الطلب (lib/../sql/24_web_bundles_pos.sql).
export default function BundleBuy({ b, lang, available }: { b: SiteBundle; lang: Lang; available: number }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const [qty, setQty] = useState(1);
  const name = lang === "ar" ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const images = bundleImages(b);
  const out = available <= 0;
  // السطر اللي في السلة أصلًا عند السقف: الزرار ما يقولش «اتضاف» والكمية ما زادتش.
  const inCart = cart.lines.find((l) => l.variantId === `bundle:${b.id}`);
  const cap = Math.min(10, Number.isFinite(available) ? available : inCart?.maxQty ?? 10) // سقف API الطلبات لكمية الباندل;
  const atCap = !out && !!inCart && inCart.qty >= cap;
  const maxSelectable = Math.max(0, cap - (inCart?.qty ?? 0));
  const chosenQty = Math.min(qty, Math.max(1, maxSelectable));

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
        price: Number(b.price),
        categoryId: "",
        brand: "",
        image: images[0] || (b.items.find((i) => i.image_url)?.image_url ?? ""),
        ...(Number.isFinite(available) ? { maxQty: available } : {}),
      },
      chosenQty,
    );
    if (ok) { setAdded(true); setTimeout(() => setAdded(false), 1500); }
  }

  return (
    <div className="space-y-2">
      {!out && !atCap && maxSelectable > 1 && (
        <div className="flex items-center justify-center gap-3">
          <span className="text-sm font-bold">{lang === "ar" ? "الكمية" : "Quantity"}</span>
          <div className="flex items-center rounded-lg border">
            <button type="button" className="min-h-11 min-w-11 p-3 disabled:opacity-40" disabled={chosenQty <= 1} aria-label={lang === "ar" ? "تقليل كمية الباندل" : "Decrease bundle quantity"} onClick={() => setQty(Math.max(1, chosenQty - 1))}><Minus size={16} /></button>
            <span aria-live="polite" className="w-8 text-center font-bold">{num(chosenQty, lang)}</span>
            <button type="button" className="min-h-11 min-w-11 p-3 disabled:opacity-40" disabled={chosenQty >= maxSelectable} aria-label={lang === "ar" ? "زيادة كمية الباندل" : "Increase bundle quantity"} onClick={() => setQty(Math.min(maxSelectable, chosenQty + 1))}><Plus size={16} /></button>
          </div>
        </div>
      )}
      <button type="button" onClick={add} disabled={out || atCap} className="btn btn-primary w-full !py-3 text-base disabled:opacity-40">
        {added ? <Check size={18} /> : out ? <ShoppingBag size={18} /> : <Plus size={18} />}
        {out
          ? (lang === "ar" ? "نفد المخزون" : "Sold out")
          : atCap
            ? (lang === "ar" ? "وصلت لأقصى كمية متاحة — موجود في السلة" : "Maximum available — already in your cart")
            : added
            ? (lang === "ar" ? "اتضاف للسلة" : "Added to cart")
            : (lang === "ar" ? `ضيف الباندل — ${money(Number(b.price) * chosenQty, lang)}` : `Add bundle — ${money(Number(b.price) * chosenQty, lang)}`)}
      </button>
      {!out && available <= 3 && (
        <p className="text-center text-xs font-bold text-amber-700">
          {lang === "ar"
            ? available === 1 ? "فاضل باندل واحد بس" : available === 2 ? "فاضل باندلين بس" : `فاضل ${num(available, lang)} باندل بس`
            : `Only ${available} left`}
        </p>
      )}
    </div>
  );
}
