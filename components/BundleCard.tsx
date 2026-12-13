"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Check } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money } from "@/lib/format";
import { cardCandidates, cardSrcSet } from "@/lib/images";
import type { Lang } from "@/lib/types";
import { bundleAvailable, bundleImages, bundlePartsValue, bundleSaving, type SiteBundle } from "@/lib/pricing";

// كارت الباندل: صورة أساسية، اسم، السعر القديم مشطوب، والتوفير.
// الضغط على الكارت يفتح صفحة الباندل، وزرار «ضيف السلة» بيضيفه من غير ما يفتح الصفحة.
export default function BundleCard({ b, lang }: { b: SiteBundle; lang: Lang }) {
  const cart = useCart();
  const name = lang === "ar" ? (b.name_ar || b.name_en) : (b.name_en || b.name_ar);
  const price = Number(b.price);
  const parts = bundlePartsValue(b);
  const saving = bundleSaving(b);
  const left = bundleAvailable(b);
  const images = bundleImages(b);
  const [src, setSrc] = useState(images[0] ?? "");
  const [added, setAdded] = useState(false);

  const href = `/${lang}/bundles/${b.id}`;

  function add(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (left <= 0) return;
    cart.add(
      {
        variantId: `bundle:${b.id}`,
        bundleId: b.id,
        slug: "bundle",
        name,
        variant: b.items.map((i) => `${i.name} × ${i.qty}`).join(" + "),
        price,
        categoryId: "",
        brand: "",
        image: images[0] ?? "",
      },
      1,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <div className="lift group flex flex-col overflow-hidden rounded-2xl border-2 border-neutral-200 bg-white transition hover:border-brand-600">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-white">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={name}
            loading="lazy"
            {...(cardSrcSet(src) ? { srcSet: cardSrcSet(src)!, sizes: "(min-width: 1024px) 25vw, 50vw" } : {})}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            onError={() => {
              const list = cardCandidates(src);
              const next = list[list.length - 1];
              if (next && next !== src) setSrc(next);
            }}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-3xl font-black text-neutral-300">{name.slice(0, 1)}</span>
        )}
        {saving > 0 && (
          <span className="absolute end-2 top-2 rounded-full bg-brand-accent px-2.5 py-1 text-[11px] font-black text-black shadow">
            {lang === "ar" ? `توفير ${money(saving, lang)}` : `Save ${money(saving, lang)}`}
          </span>
        )}
        {left <= 0 && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/75 text-sm font-black text-neutral-700">
            {lang === "ar" ? "نفد المخزون" : "Sold out"}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3">
        <Link href={href} className="text-sm font-extrabold leading-snug hover:text-brand-600">{name}</Link>
        <ul className="mt-1.5 mb-2 space-y-0.5 text-[11px] text-neutral-500">
          {b.items.slice(0, 3).map((it) => (
            <li key={it.product_id} className="truncate">• {it.name} <span className="text-neutral-400">× {it.qty}</span></li>
          ))}
          {b.items.length > 3 && (
            <li className="text-neutral-400">{lang === "ar" ? `+ ${b.items.length - 3} منتجات` : `+ ${b.items.length - 3} more`}</li>
          )}
        </ul>
        <div className="mt-auto space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
            <b className="text-lg leading-tight">{money(price, lang)}</b>
            {parts > price && <span className="text-xs text-neutral-400 line-through">{money(parts, lang)}</span>}
          </div>
          <button
            type="button"
            className="btn btn-primary w-full !px-2 !py-2 text-xs disabled:opacity-40"
            disabled={left <= 0}
            onClick={add}
          >
            {added ? <Check size={14} /> : <Plus size={14} />} {lang === "ar" ? "ضيف السلة" : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
}
