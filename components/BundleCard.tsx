"use client";
import { Plus } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/types";
import type { SiteBundle } from "@/lib/pricing";

export default function BundleCard({ b, lang }: { b: SiteBundle; lang: Lang }) {
  const cart = useCart();
  const name = lang === "ar" ? b.name_ar : (b.name_en || b.name_ar);
  const price = Number(b.price);
  return (
    <div className="lift flex flex-col rounded-xl border-2 border-neutral-200 p-4 transition hover:border-brand-600">
      <p className="mb-1 text-xs font-bold text-brand-600">{lang === "ar" ? "باكدج" : "Bundle"}</p>
      <p className="text-base font-extrabold">{name}</p>
      <ul className="mt-2 mb-3 space-y-1 text-xs text-neutral-600">
        {b.items.map((it) => <li key={it.product_id}>• {it.name} <span className="text-neutral-400">× {it.qty}</span></li>)}
      </ul>
      <div className="mt-auto flex items-center justify-between gap-2">
        <b className="text-lg">{money(price, lang)}</b>
        <button
          type="button"
          className="btn btn-primary !px-3 !py-2 text-xs"
          onClick={() => cart.add({ variantId: `bundle:${b.id}`, bundleId: b.id, slug: "bundle", name, variant: b.items.map((i) => `${i.name} × ${i.qty}`).join(" + "), price, categoryId: "", brand: "" }, 1)}
        >
          <Plus size={14} /> {lang === "ar" ? "ضيف السلة" : "Add"}
        </button>
      </div>
    </div>
  );
}
