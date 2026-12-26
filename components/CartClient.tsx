"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { useStoreSettings } from "@/components/SettingsProvider";
import { shippingFor } from "@/lib/shipping";
import ProductImage from "@/components/ProductImage";
import { useCatalog } from "@/components/CatalogProvider";
import { money } from "@/lib/format";
import { useTr } from "@/components/TextProvider";
import type { Lang } from "@/lib/types";

export default function CartClient() {
  const tr = useTr();
  const lang = (useParams().lang as Lang) || "ar";
  const c = useCart();
  const settings = useStoreSettings();
  const { products } = useCatalog();
  // نفس الدالة ونفس الإعدادات اللي صفحة الدفع بتحسب بيها، فالسلة والدفع ما يختلفوش.
  // null = الإعدادات ما وصلتش، فبنقول «يتحسب عند الدفع» بدل ما نعرض رقم من عندنا.
  const ship = settings.shipping ? shippingFor(c.subtotal, settings.shipping) : null;
  if (c.lines.length === 0) return (
    <div className="container-x flex flex-col items-center gap-4 py-24 text-neutral-500"><ShoppingBag size={56} /><p className="text-lg font-bold">{tr("emptyCart", lang)}</p><Link href={`/${lang}/collections/all`} className="btn btn-primary">{tr("continue", lang)}</Link></div>
  );
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-3xl font-black">{tr("cart", lang)}</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="divide-y rounded-xl border">
          {c.lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 p-4">
              <ProductImage p={{ categoryId: l.categoryId, name: { ar: l.name, en: l.name }, brand: l.brand, image: l.image || products.find((p) => p.slug === l.slug)?.image }} size="card" priority className="h-24 w-24 shrink-0 rounded-lg [&>span]:hidden" />
              <div className="flex flex-1 flex-col justify-between">
                <div><Link href={l.bundleId ? `/${lang}/bundles/${l.bundleId}` : `/${lang}/products/${l.slug}`} className="font-bold hover:underline">{l.name}</Link><p className="text-sm text-neutral-500"><bdi>{l.variant}</bdi></p></div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center rounded-lg border">
                    <button className="p-2" aria-label="-" onClick={() => c.setQty(l.variantId, l.qty - 1)}><Minus size={14} /></button>
                    <span className="w-8 text-center font-bold">{l.qty}</span>
                    <button className="p-2" aria-label="+" onClick={() => c.setQty(l.variantId, l.qty + 1)}><Plus size={14} /></button>
                  </div>
                  <button className="text-xs underline" onClick={() => c.remove(l.variantId)}>{tr("remove", lang)}</button>
                  <b>{money(l.qty * l.price, lang)}</b>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5">
          <div className="flex justify-between"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
          <div className="flex justify-between"><span>{tr("shippingL", lang)}</span><b>{ship === null ? tr("shipAtCheckout", lang) : ship === 0 ? tr("free", lang) : money(ship, lang)}</b></div>
          <div className="flex justify-between border-t pt-3 text-lg"><b>{tr("total", lang)}</b><b>{money(c.subtotal + (ship ?? 0), lang)}</b></div>
          <Link href={`/${lang}/checkout`} className="btn btn-primary w-full">{tr("checkout", lang)}</Link>
          <Link href={`/${lang}/collections/all`} className="btn btn-outline w-full">{tr("continue", lang)}</Link>
        </aside>
      </div>
    </div>
  );
}
