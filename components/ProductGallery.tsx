"use client";
// جاليري صفحة المنتج: الصورة المختارة كبيرة، وصورها الصغيرة تحتها.
// بيستخدم نفس ProductImage بتاع باقي الموقع، فالمنظر ما بيتغيّرش.
// لو النوع المختار ليه صوره، الجاليري بيعرض صور النوع ده؛ ولو ملوش صور
// بيرجع لصور المنتج (المجموعة) زي الأول، فمفيش حاجة بتتكسر.
import { useEffect, useState } from "react";
import ProductImage from "./ProductImage";
import { useVariantPick } from "./VariantPick";
import type { Lang, Product } from "@/lib/types";

export default function ProductGallery({ p, images, variantImages, lang }: { p: Product; images: string[]; variantImages?: Record<string, string[]>; lang: Lang }) {
  const { id } = useVariantPick();
  const own = (variantImages ?? {})[id] ?? [];
  // صور النوع المختار، ولو مفيش بترجع لصور المجموعة.
  const list = own.length ? own : images;
  const [pick, setPick] = useState(0);
  // تغيير النوع بيبدأ من أول صورة في النوع الجديد.
  useEffect(() => { setPick(0); }, [id]);
  const at = Math.min(pick, Math.max(0, list.length - 1));
  const shown = list[at] ?? p.image ?? "";
  return (
    <div className="rv grid gap-3">
      {/* مربع ثابت الارتفاع (aspect-square) عشان الصورة ما تعملش أي قفزة في الصفحة */}
      <ProductImage p={{ ...p, image: shown }} size="hero" priority className="aspect-square w-full rounded-2xl" />
      {list.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {list.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setPick(i)}
              aria-label={lang === "ar" ? `صورة ${i + 1}` : `Photo ${i + 1}`}
              aria-current={i === at ? "true" : undefined}
              className={`block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${i === at ? "ring-2 ring-brand-600" : "opacity-70 hover:opacity-100"}`}
            >
              <ProductImage p={{ ...p, image: src }} size="card" className="aspect-square w-full rounded-lg [&>span]:hidden" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
