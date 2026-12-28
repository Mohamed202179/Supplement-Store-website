"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cardCandidates, cardSrcSet, variantCandidates, type ImgSize } from "@/lib/images";

// صورة عادية بنسخ التخزين الحالية (نفس نظام ProductImage، من غير محسن خارجي):
// الكارت بيطلب w400/w600 WebP على حسب الشاشة، والكبير w1200، ولو النسخة
// مش موجودة بنرجع للأصل في صمت بدل أيقونة صورة مكسورة. اللينك الخارجي
// (مش على تخزين Supabase) بيعدي زي ما هو، فصور الأدمن من أي موقع ما بتتكسرش.
export default function VariantImg({
  src: full,
  size = "card",
  alt = "",
  className,
  style,
  sizes,
  priority = false,
}: {
  src: string;
  size?: ImgSize;
  alt?: string;
  className?: string;
  style?: CSSProperties & Record<string, string | number>;
  sizes?: string;
  priority?: boolean;
}) {
  const candidates = size === "card" ? cardCandidates(full) : variantCandidates(full, size);
  const [attempt, setAttempt] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => { setAttempt(0); }, [full, size]);
  const src = candidates[Math.min(attempt, candidates.length - 1)] ?? full;
  const srcSet = attempt === 0 && size === "card" ? cardSrcSet(full) : undefined;
  // النسخة ممكن تفشل قبل ما React يركّب onError (تحميل مع أول HTML)،
  // فبنقرأ حالة الصورة بنفسنا ونكمّل سلسلة الرجوع للأصل.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete || el.naturalWidth > 0) return;
    if (attempt < candidates.length - 1) setAttempt(attempt + 1);
  }, [src, attempt, candidates.length]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      {...(srcSet ? { srcSet, sizes: sizes ?? "(min-width: 768px) 300px, 50vw" } : {})}
      alt={alt}
      className={className}
      style={style}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      {...(priority ? ({ fetchPriority: "high" } as Record<string, string>) : {})}
      onError={() => { if (attempt < candidates.length - 1) setAttempt(attempt + 1); }}
    />
  );
}
