"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cardCandidates, cardSrcSet, heroSrcSet, variantCandidates, type ImgSize } from "@/lib/images";

// صورة عادية بنسخ التخزين الحالية (نفس نظام ProductImage، من غير محسن خارجي):
// الكارت بيطلب w400/w600 WebP على حسب الشاشة، والكبير w1200، ولو النسخة
// مش موجودة بنرجع للأصل في صمت بدل أيقونة صورة مكسورة. اللينك الخارجي
// (مش على تخزين Supabase) بيعدي زي ما هو، فصور الأدمن من أي موقع ما بتتكسرش.
//
// eager: تحميل فوري بأولوية منخفضة. لازم لصور كروت الباندلز: الكروت اللي
// برّه الشاشة أفقيًا في الكاروسيل على الموبايل ما بيتحمّلش الـlazy بتاعها
// خالص (اتقاس: ٥ من ٩ صور ما خلّصتش تحميل بعد ١٥ ثانية)، فالعميل لما
// يقلّب للكارت يلاقي مكان الصورة فاضي. الـeager بيحمّلها من الأول في
// الخلفية من غير ما يزاحم صورة الهيرو (fetchPriority منخفض).
// is-loaded: كلاس بيتحط لما الصورة تخلّص تحميل فعلًا، عشان مكانها يبان
// بهيكل تحميل خفيف قبل ما توصل بدل فراغ شكله «الصورة مش ظاهرة».
export default function VariantImg({
  src: full,
  size = "card",
  alt = "",
  className,
  style,
  sizes,
  priority = false,
  eager = false,
  onFinalError,
}: {
  src: string;
  size?: ImgSize;
  alt?: string;
  className?: string;
  style?: CSSProperties & Record<string, string | number>;
  sizes?: string;
  priority?: boolean;
  eager?: boolean;
  // بيتنادى لما كل النسخ والأصل يفشلوا، عشان المكان ما يفضلش فاضي بصمت.
  onFinalError?: () => void;
}) {
  const candidates = size === "card" ? cardCandidates(full) : variantCandidates(full, size);
  const [attempt, setAttempt] = useState(0);
  const [srcSetOff, setSrcSetOff] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // فشل نهائي (كل النسخ والأصل): حالة أخيرة بتوقف هيكل التحميل وبتخفي
  // أيقونة الصورة المكسورة، بدل shimmer بيتحرك للأبد. onFinalError زي ما هو.
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const finalErrorRef = useRef(onFinalError);
  finalErrorRef.current = onFinalError;
  const [prevKey, setPrevKey] = useState(`${full}|${size}`);
  const key = `${full}|${size}`;
  if (key !== prevKey) {
    setPrevKey(key);
    setAttempt(0);
    setSrcSetOff(false);
    setLoaded(false);
    setFailed(false);
  }
  const src = candidates[Math.min(attempt, candidates.length - 1)] ?? full;
  const srcSet = attempt === 0 && !srcSetOff ? (size === "card" ? cardSrcSet(full) : heroSrcSet(full)) : undefined;
  // رجوع واعٍ بـcurrentSrc: نسخة srcset الصغيرة الفاشلة (w400 كارت/w600
  // هيرو) بتروح للنسخة الأكبر في src، مش للأصل الخام.
  const advance = (el: HTMLImageElement | null) => {
    const cur = el?.currentSrc || "";
    // لسه بنستنى تحميل src الأكبر بعد إطفاء srcset: الفشل القديم ما يقدّمش السلسلة.
    if (srcSetOff && attempt === 0 && /-w(400|600)\.webp/.test(cur) && !cur.includes(candidates[0])) return;
    if (srcSet && /-w(400|600)\.webp/.test(cur) && !cur.includes(candidates[0])) { setSrcSetOff(true); return; }
    if (attempt < candidates.length - 1) setAttempt(attempt + 1);
    else { setFailed(true); finalErrorRef.current?.(); }
  };
  // النسخة ممكن تفشل قبل ما React يركّب onError (تحميل مع أول HTML)،
  // فبنقرأ حالة الصورة بنفسنا ونكمّل سلسلة الرجوع للأصل. ونفس الفحص
  // بيعلّم الصورة اللي خلّصت قبل الـhydration إنها محمّلة.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) { setLoaded(true); return; }
    advance(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, srcSet, attempt, candidates.length]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      {...(src.includes(".supabase.co/storage/") ? { crossOrigin: "anonymous" as const } : {})}
      {...(srcSet ? { srcSet, sizes: sizes ?? (size === "card" ? "(min-width: 768px) 300px, 50vw" : "100vw") } : {})}
      alt={alt}
      className={[className, loaded ? "is-loaded" : "", failed ? "is-failed" : ""].filter(Boolean).join(" ") || undefined}
      style={failed ? { ...style, opacity: 0 } : style}
      loading={priority || eager ? "eager" : "lazy"}
      decoding="async"
      {...(priority
        ? ({ fetchPriority: "high" } as Record<string, string>)
        : eager
          ? ({ fetchPriority: "low" } as Record<string, string>)
          : {})}
      onLoad={() => setLoaded(true)}
      onError={(e) => { setLoaded(false); advance(e.currentTarget); }}
    />
  );
}
