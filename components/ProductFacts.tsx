"use client";
import type { Product } from "@/lib/types";
import { useVariantPick } from "./VariantPick";
import { normalizeSizeLabel, sizeOptions } from "@/lib/variantPick";

// صندوق المعلومات بيظهر دايمًا: سطر القسم موجود حتى لو المنتج بلا ماركة
// أو بلا قسم («بدون قسم» من الصفحة)، والماركة بتظهر بس لو مكتوبة فعلًا —
// مفيش ماركة مخترعة. كده منتج زي Shdad 8 أو EZE ما بيبقاش بلا صندوق.
export default function ProductFacts({ p, category, labels }: { p: Product; category: string; labels: Record<"title" | "size" | "servings" | "serving" | "protein" | "brand" | "category", string> }) {
  const { id } = useVariantPick();
  const variant = p.variants.find(v => v.id === id);
  const current = variant?.facts;
  // الحجم دايمًا ظاهر لو موجود في البيانات، مطبّع العرض، وبيتبع المقاس المختار.
  const sizes = sizeOptions(p);
  const size = variant?.size?.trim() ? normalizeSizeLabel(variant.size) : (sizes.length === 1 ? sizes[0].label : "");
  // Live catalog product-wide serving values are blank; only demo data has these defaults.
  const rows = [[labels.size, size], [labels.servings, current?.servings ?? p.facts.servings], [labels.serving, current?.serving ?? p.facts.serving],
    [labels.protein, p.facts.protein], [labels.brand, p.brand], [labels.category, category]].filter(([,value]) => value?.trim());
  if (!rows.length) return null;
  return <section className="rv"><h2 className="h-section mb-4 !text-xl">{labels.title}</h2>
    <dl className="divide-y rounded-xl border text-sm">{rows.map(([label, value]) => (
      <div key={label} className="flex justify-between gap-3 px-4 py-3"><dt className="text-neutral-500">{label}</dt><dd className="text-end font-bold" dir="auto">{value}</dd></div>
    ))}</dl>
  </section>;
}
