"use client";
// جاليري صفحة المنتج: الصورة المختارة كبيرة، وصورها الصغيرة تحتها.
// بيستخدم نفس ProductImage بتاع باقي الموقع، فالمنظر ما بيتغيّرش:
// نفس الإطار المربع ونفس شارة البراند. المنتج اللي مالوش صور زيادة
// ما بيوصلش هنا خالص (صفحة المنتج بتعرض شكله القديم زي ما هو).
import { useState } from "react";
import ProductImage from "./ProductImage";
import type { Lang, Product } from "@/lib/types";

export default function ProductGallery({ p, images, lang }: { p: Product; images: string[]; lang: Lang }) {
  const [pick, setPick] = useState(0);
  const at = Math.min(pick, images.length - 1);
  return (
    <div className="rv grid gap-3">
      {/* مربع ثابت الارتفاع (aspect-square) عشان الصورة ما تعملش أي قفزة في الصفحة */}
      <ProductImage p={{ ...p, image: images[at] }} className="aspect-square w-full rounded-2xl" />
      <div className="grid grid-cols-4 gap-3">
        {images.map((src, i) => (
          <button
            key={`${src}-${i}`}
            type="button"
            onClick={() => setPick(i)}
            aria-label={lang === "ar" ? `صورة ${i + 1}` : `Photo ${i + 1}`}
            aria-current={i === at ? "true" : undefined}
            className={`block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${i === at ? "ring-2 ring-brand-600" : "opacity-70 hover:opacity-100"}`}
          >
            <ProductImage p={{ ...p, image: src }} className="aspect-square w-full rounded-lg [&>span]:hidden" />
          </button>
        ))}
      </div>
    </div>
  );
}
