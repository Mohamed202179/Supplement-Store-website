"use client";
import type { Lang, Product } from "@/lib/types";
import { useVariantPick } from "./VariantPick";
import { localizeSizeLabel, sizeOptions } from "@/lib/variantPick";

// صندوق المعلومات بيظهر دايمًا: سطر القسم موجود حتى لو المنتج بلا ماركة
// أو بلا قسم («بدون قسم» من الصفحة)، والماركة بتظهر بس لو مكتوبة فعلًا —
// مفيش ماركة مخترعة. كده منتج زي Shdad 8 أو EZE ما بيبقاش بلا صندوق.
export default function ProductFacts({ p, category, labels, lang = "en" }: { p: Product; category: string; lang?: Lang; labels: Record<"title" | "size" | "servings" | "serving" | "protein" | "brand" | "category", string> }) {
  const { id } = useVariantPick();
  const variant = p.variants.find(v => v.id === id);
  const current = variant?.facts;
  // الحجم دايمًا ظاهر لو موجود في البيانات، مطبّع العرض، وبيتبع المقاس المختار.
  const sizes = sizeOptions(p);
  const size = variant?.size?.trim() ? localizeSizeLabel(variant.size, lang) : (sizes.length === 1 ? localizeSizeLabel(sizes[0].label, lang) : "");
  // Live catalog product-wide serving values are blank; only demo data has these defaults.
  // حجم الجرعة كان بيطلع خام («3gm»): نفس تطبيع/تعريب الحجم. والحصص رقم
  // عاري بيتحول لأرقام عربية في العربي بس.
  const servingsRaw = (current?.servings ?? p.facts.servings ?? "").trim();
  const servings = /^\d+(\.\d+)?$/.test(servingsRaw) && lang === "ar"
    ? servingsRaw.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)])
    : localizeSizeLabel(servingsRaw, lang);
  const rows = [[labels.size, size], [labels.servings, servings], [labels.serving, localizeSizeLabel(current?.serving ?? p.facts.serving ?? "", lang)],
    [labels.protein, localizeSizeLabel(p.facts.protein ?? "", lang)], [labels.brand, p.brand], [labels.category, category]].filter(([,value]) => value?.trim());
  if (!rows.length) return null;
  return <section className="rv"><h2 className="h-section mb-4 !text-xl">{labels.title}</h2>
    <dl className="divide-y rounded-xl border text-sm">{rows.map(([label, value]) => (
      <div key={label} className="flex justify-between gap-3 px-4 py-3"><dt className="text-neutral-500">{label}</dt><dd className="text-end font-bold" dir="auto">{value}</dd></div>
    ))}</dl>
  </section>;
}
