"use client";
// معرض صور صفحة الباندل: الصورة المختارة كبيرة والمصغّرات تحتها أزرار
// بتبدّلها، على نفس نمط ProductGallery بتاع صفحة المنتج. قبل كده
// المصغّرات كانت صور ساكتة شكلها تفاعلي والدوس عليها ما بيعملش حاجة.
// الشارات (وفّر/نفد المخزون) بتيجي children من الصفحة زي ما هي،
// والباندل اللي ملهوش صور مرفوعة بيوري كولاج منتجاته (fallback).
import { useEffect, useState, type ReactNode } from "react";
import VariantImg from "./VariantImg";
import type { Lang } from "@/lib/types";

export default function BundleGallery({
  images,
  name,
  lang,
  fallback,
  children,
}: {
  images: string[];
  name: string;
  lang: Lang;
  fallback?: ReactNode;
  children?: ReactNode;
}) {
  const [pick, setPick] = useState(0);
  // قائمة أقصر بعد تحديث: pick بيتثبت جوه حدودها بدل ما يشاور لصورة غلط.
  useEffect(() => { if (pick >= images.length) setPick(0); }, [images.length, pick]);
  const safePick = pick < images.length ? pick : 0;
  const shown = images[safePick] ?? images[0];
  const thumbs = images; // الأدمن بيسمح بـ12: قص 8 كان بيخفي الباقي نهائيًا
  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border-2 border-neutral-200 bg-neutral-50">
        {shown ? (
          <VariantImg src={shown} size="hero" alt={name} sizes="(min-width: 1024px) 600px, 100vw" priority className="h-full w-full object-cover" />
        ) : (
          fallback
        )}
        {children}
      </div>
      {thumbs.length > 1 && (
        <div className="grid grid-cols-4 gap-2">
          {thumbs.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setPick(i)}
              aria-label={lang === "ar" ? `${name} — صورة ${(i + 1).toLocaleString("ar-EG")}` : `${name} — photo ${i + 1}`}
              aria-current={i === safePick ? "true" : undefined}
              className={`block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${i === safePick ? "" : "opacity-70 hover:opacity-100"}`}
            >
              <VariantImg
                src={url}
                size="card"
                sizes="(min-width: 768px) 160px, 25vw"
                alt=""
                className={`aspect-square w-full rounded-lg border-2 object-cover ${i === safePick ? "border-brand-600" : "border-neutral-200"}`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
