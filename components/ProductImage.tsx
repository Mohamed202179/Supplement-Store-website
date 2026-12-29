"use client";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Product } from "@/lib/types";
import { categories } from "@/lib/data/mock";
import { variantCandidates, cardCandidates, cardSrcSet, heroSrcSet, type ImgSize } from "@/lib/images";

// Placeholder pack shot drawn in SVG, colored by category. Replace with real product images later.
// لكل صورة نسختين WebP جنب الأصل (‎-w1200 و‎-w600). الكارت والقوايم بينزّلوا
// نسخة 600، وصفحة المنتج بتنزّل 1200. لو نسخة مش موجودة (صورة لسه ما اتعالجتش)
// بترجع للأصل بدل صورة مكسورة. أول صورة في القايمة بتاخد priority عشان تتحمّل
// الأول، والباقي lazy.
export default function ProductImage({ p, className = "", size, priority = false, alt: altOverride, sizes: sizesProp }: {
  p: Pick<Product, "categoryId" | "name" | "brand"> & { image?: string };
  className?: string;
  size?: ImgSize;
  priority?: boolean;
  // عرض العرض الفعلي من موضع الاستخدام (مصغّرة بحث/سلة/جاليري): المتصفح
  // يختار w400 بدل w600 لما المعروض صغير.
  sizes?: string;
  // صفحة المنتج: الاسم عنوان مجاور، فالصورة زخرفية لقارئ الشاشة (alt="")
  // بدل تكرار الاسم والماركة قبل العنوان. الكروت من غيره زي ما هي.
  alt?: string;
}) {
  // النص البديل بلغة الصفحة: الإنجليزي كان بيقرأ اسم المنتج بالعربي.
  const pathname = usePathname();
  const alt = altOverride ?? (pathname?.startsWith("/en") ? (p.name.en || p.name.ar) : (p.name.ar || p.name.en));
  const tint = categories.find((c) => c.id === p.categoryId)?.tint ?? "#334155";
  const full = p.image;
  // webp، وبعدين jpg، وبعدين الأصل. الكارت بيفضل 600 وصفحة المنتج 1200 في
  // كل الحالات، فالنسخة الصغيرة عمرها ما بتحل مكان الكبيرة.
  const candidates = full ? (size === "card" ? cardCandidates(full) : size ? variantCandidates(full, size) : [full]) : [];
  const [attempt, setAttempt] = useState(0);
  const [srcSetOff, setSrcSetOff] = useState(false);
  // أول محاولة بتاخد النسخ مع بعض (كارت w400/w600، هيرو w600/w1200)،
  // والمتصفح يختار على حسب عرض الشاشة.
  const srcSet = attempt === 0 && !srcSetOff && full
    ? (size === "card" ? cardSrcSet(full) : size === "hero" ? heroSrcSet(full) : undefined)
    : undefined;
  // الصورة ما بتظهرش غير لما تتحمّل فعلاً. لو النسخة الصغيرة مش موجودة، بنجرّب
  // اللي بعدها في صمت — من غير أي أيقونة صورة مكسورة، الهيكل الرمادي هو اللي
  // ظاهر لحد ما نسخة تتحمّل.
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // تبديل المصدر بيصفّر الحالة أثناء الرندر، فأول رندر بالصورة الجديدة
  // ما يستخدمش محاولة/حالة الصورة القديمة.
  const [prevKey, setPrevKey] = useState(`${full ?? ""}|${size ?? ""}`);
  const key = `${full ?? ""}|${size ?? ""}`;
  if (key !== prevKey) {
    setPrevKey(key);
    setAttempt(0);
    setSrcSetOff(false);
    setLoaded(false);
    setFailed(false);
  }
  const src = candidates[Math.min(attempt, candidates.length - 1)] ?? "";
  // الصورة الافتراضية بتتحمّل مع أول HTML، يعني ممكن تكون فشلت (النسخة مش
  // موجودة) قبل ما React يركّب onError — والحدث وقتها بيضيع والصورة تفضل
  // فاضية للأبد. بنقرأ حالة الصورة بنفسنا كل ما الـsrc يتغيّر ونكمّل السلسلة.
  // سلسلة رجوع واعية بالنسخة الفاشلة فعلًا (currentSrc): w400 فاشلة من
  // srcset بتروح w600 (src الافتراضي) مش للأصل الخام، وw600 هيرو فاشلة
  // بتروح w1200. إطفاء srcset بس بيخلي المتصفح يحمّل src.
  const advance = (el: HTMLImageElement | null) => {
    const cur = el?.currentSrc || "";
    // لسه بنستنى تحميل src الأكبر بعد إطفاء srcset: الفشل القديم ما يقدّمش السلسلة.
    if (srcSetOff && attempt === 0 && /-w(400|600)\.webp/.test(cur) && !cur.includes(candidates[0])) return;
    if (srcSet && /-w(400|600)\.webp/.test(cur) && !cur.includes(candidates[0])) { setSrcSetOff(true); return; }
    if (attempt < candidates.length - 1) setAttempt(attempt + 1);
    else setFailed(true);
  };
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) setLoaded(true);
    else advance(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, srcSet, candidates.length]);
  const acc = p.categoryId === "accessories";
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-white ${className}`}>
      {/* الهيكل بيفضل ظاهر لحد ما الصورة تتحمّل فعلًا — كان بيختفي بعد
          نص ثانية بتوقيت ثابت فالصورة البطيئة تسيب مربع أبيض فاضي. */}
      {!loaded && !failed && <span className="img-skel" aria-hidden />}
      {src && !failed ? <img ref={imgRef} src={src} alt={alt} {...(src.includes(".supabase.co/storage/") ? { crossOrigin: "anonymous" as const } : {})} {...(srcSet ? { srcSet, sizes: sizesProp ?? (size === "hero" ? "(min-width: 1024px) 600px, 100vw" : "(min-width: 1280px) 300px, (min-width: 768px) 33vw, 50vw") } : {})}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        {...(priority ? ({ fetchpriority: "high" } as Record<string, string>) : {})}
        onLoad={() => setLoaded(true)}
        // النسخة ناقصة (صورة لسه ما اتعالجتش): بنجرب الصيغة التانية، وبعدين الأصل.
        // الصورة مش ظاهرة قبل كده، فمفيش أي لحظة صورة مكسورة.
        onError={(e) => advance(e.currentTarget)}
        className={`${priority ? "" : "img-pop "}h-full w-full object-contain transition-opacity duration-300 ${loaded || priority ? "opacity-100" : "opacity-0"}`} /> : <svg viewBox="0 0 200 240" className="img-pop h-[82%] drop-shadow-xl transition duration-500 ease-out group-hover:-translate-y-2 group-hover:-rotate-3 group-hover:scale-105" aria-hidden>
        {acc ? (
          <>
            <rect x="62" y="40" width="76" height="170" rx="14" fill={tint} />
            <rect x="62" y="40" width="76" height="30" rx="10" fill="#111" />
            <rect x="75" y="110" width="50" height="50" rx="8" fill="#fff" opacity=".9" />
          </>
        ) : (
          <>
            <rect x="45" y="22" width="110" height="26" rx="8" fill="#111" />
            <rect x="38" y="44" width="124" height="176" rx="16" fill={tint} />
            <rect x="38" y="44" width="124" height="176" rx="16" fill={`url(#${gradientId})`} />
            <rect x="52" y="86" width="96" height="84" rx="8" fill="#fff" opacity=".95" />
            <rect x="60" y="96" width="50" height="7" rx="3" fill="#111" />
            <rect x="60" y="110" width="76" height="5" rx="2" fill="#999" />
            <rect x="60" y="122" width="64" height="5" rx="2" fill="#bbb" />
            <rect x="60" y="146" width="30" height="14" rx="3" fill={tint} />
          </>
        )}
        <defs>
          <linearGradient id={gradientId} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".25" /><stop offset=".35" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></linearGradient>
        </defs>
      </svg>}
      {p.brand?.trim() && <span aria-hidden="true" className="absolute bottom-2 start-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{p.brand}</span>}
    </div>
  );
}
