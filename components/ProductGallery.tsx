"use client";
// جاليري صفحة المنتج: الصورة المختارة كبيرة، وصور المنتج مصغّرات تحتها.
// بيستخدم نفس ProductImage بتاع باقي الموقع، فالمنظر ما بيتغيّرش.
// - صور المنتج (images) هي الجاليري اللي بيتعرض: كلها مصغّرات، وأول صورة كبيرة.
// - صور النوع المختار (variantImages): صور المالك للنوع (sql/22) الأول، ولو مفيش
//   صور للنوع بنستخدم صورة النوع الواحدة، ولو مفيش خالص بنرجع لصور المنتج/المجموعة.
//   صور النوع بتبقى هي الشريط والصورة الكبيرة، عشان ما تتغلّبش عليها صور المجموعة.
// - صورة واحدة بس = نفس الشكل القديم بالحرف، من غير أي مصغّرات.
import { useEffect, useState } from "react";
import ProductImage from "./ProductImage";
import { useVariantPick } from "./VariantPick";
import type { Lang, Product } from "@/lib/types";
import { num } from "@/lib/format";

export default function ProductGallery({ p, images, variantImages, lang }: { p: Product; images: string[]; variantImages?: Record<string, string[]>; lang: Lang }) {
  const { id } = useVariantPick();
  const variantImage = (variantImages ?? {})[id]?.[0] ?? "";
  // صور المالك للنوع لوحده (variantOwn). النوع اللي ملهوش صور بيفضل على جاليري المنتج.
  const ownPhotos = ((p as Product & { variantOwn?: Record<string, string[]> }).variantOwn ?? {})[id] ?? [];
  // الأولوية: صور النوع المختار، وبعدها جاليري المنتج، وبعدها صورة النوع، وبعدها صورة المنتج.
  const baseList = ownPhotos.length ? ownPhotos : images.length ? images : variantImage ? [variantImage] : [];
  // صورة النوع المختار لازم تبقى في شريط المصغّرات ومتعلّمة كمختارة:
  // قبل كده الكبيرة كانت صورة النوع والشريط صور المنتج، فمفيش مصغّرة
  // مطابقة والضغط على أي مصغّرة بيبدّل لصورة مش بتاعة النوع.
  // مقارنة بعد نزع باراميترات النسخ (?v= ولاحقة -w600.webp): نفس الصورة
  // برابطين مختلفين الشكل ما تتكررش مصغّرتين لنفس الواجهة.
  const norm = (u: string) => u.split("?")[0].replace(/-w(400|600|1200)\.webp$/i, "");
  const list = variantImage && !baseList.some((u) => norm(u) === norm(variantImage)) ? [variantImage, ...baseList] : baseList;
  // رقم الصورة اللي العميل داس عليها بنفسه (null = ماشي على صورة النوع).
  const [pick, setPick] = useState<number | null>(null);
  // تغيير النوع بيرجّع الصورة الكبيرة لصورة النوع الجديد.
  useEffect(() => { setPick(null); }, [id]);
  const picked = pick !== null && list[pick] ? list[pick] : "";
  const shown = picked || variantImage || list[0] || p.image || "";
  const shownIndex = pick !== null && list[pick] ? pick : list.indexOf(shown);
  return (
    <div className="rv grid gap-3">
      {/* مربع ثابت الارتفاع (aspect-square) عشان الصورة ما تعملش أي قفزة في الصفحة */}
      <ProductImage p={{ ...p, image: shown }} size="hero" priority alt="" className="aspect-square w-full rounded-2xl" />
      {list.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {list.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setPick(i)}
              aria-label={lang === "ar" ? `صورة ${num(i + 1, lang)}` : `Photo ${i + 1}`}
              aria-current={i === shownIndex ? "true" : undefined}
              aria-pressed={i === shownIndex}
              className={`block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${i === shownIndex ? "ring-2 ring-brand-600" : "opacity-70 hover:opacity-100"}`}
            >
              <ProductImage p={{ ...p, image: src }} size="card" sizes="(min-width: 1024px) 150px, 25vw" alt="" className="aspect-square w-full rounded-lg [&>span:not(.img-skel)]:hidden" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
