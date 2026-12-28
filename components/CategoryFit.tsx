"use client";
// صور «تسوّق حسب القسم» بتيجي من المالك بأحجام مختلفة: المنتج ممكن يملا الصورة
// أو يبقى صغير في نصها بهامش كبير، فبيبان أصغر من اللي جنبه على الكارت.
// هنا بنقيس حدود المحتوى الحقيقية (الشفاف أو الأبيض = هامش) وبنكبّر الصورة
// الصغيرة لحد ارتفاع ثابت — من غير ما نلمس ملف المالك. الصور اللي خلفيتها
// حقيقية (مش هامش) ما بتتكبرش، عشان ما يبانش إطار حوالين صورة كاملة.
import { useEffect, useRef, useState } from "react";
import { cardCandidates, cardSrcSet } from "@/lib/images";

const TARGET_H = 0.84; // ارتفاع المحتوى المستهدف نسبةً لارتفاع الصورة
const MIN_H = 0.8;     // أقل من كده الصورة بتتكبر
const MAX_SCALE = 1.4; // سقف التكبير (الصور 1000px فمفيش فقد جودة)

export default function CategoryFit({ src: full, className = "dd-cat-img", alt = "" }: { src: string; className?: string; alt?: string }) {
  const [scale, setScale] = useState(1);
  // نسخة الكارت (w400/w600) بدل الأصل الخام، والقياس على نفس النسخة المعروضة
  // عشان الصورة ما تتنزّلش مرتين. لو النسخة مش موجودة بنرجع للأصل.
  const candidates = cardCandidates(full);
  const [attempt, setAttempt] = useState(0);
  const src = candidates[Math.min(attempt, candidates.length - 1)] ?? full;
  const srcSet = attempt === 0 ? cardSrcSet(full) : undefined;
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => { setAttempt(0); setScale(1); }, [full]);

  useEffect(() => {
    let alive = true;
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      try {
        const W = 160;
        const h = Math.max(1, Math.round((im.naturalHeight / im.naturalWidth) * W));
        const c = document.createElement("canvas");
        c.width = W;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, W, h);
        ctx.drawImage(im, 0, 0, W, h);
        const d = ctx.getImageData(0, 0, W, h).data;
        let top = h;
        let bottom = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            const a = d[i + 3];
            const bg = a < 16 || (d[i] >= 245 && d[i + 1] >= 245 && d[i + 2] >= 245);
            if (!bg) {
              if (y < top) top = y;
              if (y > bottom) bottom = y;
              break;
            }
          }
        }
        if (!alive || bottom < 0) return;
        const contentH = (bottom - top + 1) / h;
        if (contentH > 0 && contentH < MIN_H) {
          setScale(Math.min(MAX_SCALE, TARGET_H / contentH));
        }
      } catch {
        // صورة مش مسموح نقراها (CORS) أو صيغة غريبة: بنسيبها زي ما هي.
      }
    };
    // خطأ القياس ما يقدّمش سلسلة عرض الصورة: القياس على نفس النسخة
    // المعروضة فعلًا (currentSrc) وفشله بيعدي بصمت.
    im.onerror = () => { /* القياس اختياري */ };
    im.src = imgRef.current?.currentSrc || src;
    return () => { alive = false; };
  }, [src, attempt, candidates.length]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      className={className}
      src={src}
      {...(srcSet ? { srcSet, sizes: "320px" } : {})}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => { if (attempt < candidates.length - 1) setAttempt(attempt + 1); }}
      style={scale !== 1 ? { scale: String(Number(scale.toFixed(3))) } : undefined}
    />
  );
}
