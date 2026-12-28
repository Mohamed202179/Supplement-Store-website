"use client";
import { useState } from "react";
import { Check, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money, num } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { bundleImages, type SiteBundle } from "@/lib/pricing";

// زرار «ضيف الباندل للسلة» في صفحة الباندل. بيضيف الباندل كسطر واحد في السلة،
// والسيرفر هو اللي بيفكّه لمكوّناته وقت الطلب (lib/../sql/24_web_bundles_pos.sql).
export default function BundleBuy({ b, lang, available }: { b: SiteBundle; lang: Lang; available: number }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const name = lang === "ar" ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const images = bundleImages(b);
  const out = available <= 0;
  // السطر اللي في السلة أصلًا عند السقف: الزرار ما يقولش «اتضاف» والكمية ما زادتش.
  const inCart = cart.lines.find((l) => l.variantId === `bundle:${b.id}`);
  const cap = Math.min(10, Number.isFinite(available) ? available : inCart?.maxQty ?? 10) // سقف API الطلبات لكمية الباندل;
  const atCap = !out && !!inCart && inCart.qty >= cap;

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
      1,
    );
    if (ok) { setAdded(true); setTimeout(() => setAdded(false), 1500); }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={add} disabled={out || atCap} className="btn btn-primary w-full !py-3 text-base disabled:opacity-40">
        {added ? <Check size={18} /> : out ? <ShoppingBag size={18} /> : <Plus size={18} />}
        {out
          ? (lang === "ar" ? "نفد المخزون" : "Sold out")
          : atCap
            ? (lang === "ar" ? "وصلت لأقصى كمية متاحة — موجود في السلة" : "Maximum available — already in your cart")
            : added
            ? (lang === "ar" ? "اتضاف للسلة" : "Added to cart")
            : (lang === "ar" ? `ضيف الباندل — ${money(Number(b.price), lang)}` : `Add bundle — ${money(Number(b.price), lang)}`)}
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
