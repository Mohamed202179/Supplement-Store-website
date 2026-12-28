"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { productCount } from "@/lib/format";
import CategoryFit from "./CategoryFit";
import type { Lang } from "@/lib/types";

export type DdCategoryCard = {
  href: string;
  label: string;
  count: number | null;
  img?: string;
  // كولاج صور المنتجات (زي كارت الباكدج): بيظهر مكان الصورة الواحدة لما يبقى فيه أكتر من صورة.
  imgs?: string[];
  // حركة كارت «Bundles offers» (طلب المالك): ٣ صور بيلفّوا على مسار دايرة باستمرار،
  // واللي في النص بتكبر ٢٥٪ وتثبت ٣ ثواني، والتانيتين بتصغروا ٢٥٪.
  orbit?: string[];
};

// أقسام المتجر بتصميم القالب الجديد، بنفس قياسات نسخة التصميم:
// كارت ٢٥٢×٣٦٦ على الديسكتوب و٥ كروت في الصف، صورة القسم ١٩٦×٢٥٨ فوق دايرة منقّطة
// ٢٠٥، وظل أرضي ١٤٥×٢٢ تحت الصورة، وسطر الاسم والعدد، وزرار دايروي ٤٤.
// الحركة: الشريط بيتقدّم كارت كل ٥ ثواني، بيقف مع الماوس ويرجع بعد ٧ ثواني،
// وبيحترم تقليل الحركة، وبيتسنّب على الكروت، وشريط تقدّم ٣px بيتحرك مع التمرير الحقيقي.
export default function DdCategories({ lang, title, linkHref, linkLabel, cards }: {
  lang: Lang; title: string; linkHref: string; linkLabel: string; cards: DdCategoryCard[];
}) {
  const ar = lang === "ar";
  const rail = useRef<HTMLDivElement>(null);
  const resume = useRef<number | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState({ thumb: 100, offset: 0 });

  const step = useCallback(() => {
    const track = rail.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return 266;
    const gap = parseFloat(getComputedStyle(track).columnGap || "14") || 14;
    return card.offsetWidth + gap;
  }, []);

  const maxIndex = useCallback(() => {
    const track = rail.current;
    if (!track) return Math.max(0, cards.length - 1);
    const maxScroll = track.scrollWidth - track.clientWidth;
    return Math.max(0, Math.min(cards.length - 1, Math.ceil(maxScroll / step())));
  }, [step, cards.length]);

  useEffect(() => {
    const track = rail.current;
    if (!track || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(track);
    return () => io.disconnect();
  }, []);

  // تقدّم واحد كل ٥ ثواني، بيقف مع الماوس/اللمس وبرّه الشاشة
  useEffect(() => {
    if (paused || !visible) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sign = ar ? -1 : 1;
    const t = window.setInterval(() => {
      const track = rail.current;
      if (!track) return;
      const current = Math.round(Math.abs(track.scrollLeft) / step());
      const next = current >= maxIndex() ? 0 : current + 1;
      track.scrollTo({ left: sign * next * step(), behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(t);
  }, [paused, visible, step, maxIndex, ar]);

  // شريط التقدّم بيتحسب من نسبة التمرير الفعلية
  useEffect(() => {
    const track = rail.current;
    if (!track) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const maxScroll = track.scrollWidth - track.clientWidth;
        const fraction = maxScroll > 0 ? Math.min(1, Math.abs(track.scrollLeft) / maxScroll) : 0;
        const thumb = track.scrollWidth > 0 ? Math.min(100, (track.clientWidth / track.scrollWidth) * 100) : 100;
        setProgress({ thumb, offset: fraction * (100 - thumb) });
      });
    };
    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      cancelAnimationFrame(raf);
    };
  }, [cards.length, step]);

  const pause = () => { window.clearTimeout(resume.current); setPaused(true); };
  const resumeSoon = () => {
    window.clearTimeout(resume.current);
    resume.current = window.setTimeout(() => setPaused(false), 7000);
  };

  if (!cards.length) return null;
  const sign = ar ? -1 : 1;

  return (
    <section className="dd-cats">
      <div className="dd-cats-head">
        <h2>{title}</h2>
        <Link href={linkHref} className="dd-cats-link">
          {/* أي سهم محفوظ في نص الأدمن بيتمسح والسهم الصح بيترسم حسب اللغة */}
          {linkLabel.replace(/[←→]/g, "").trim()} <span aria-hidden="true">{ar ? "←" : "→"}</span>
        </Link>
      </div>
      <div
        className="dd-cat-rail"
        ref={rail}
        aria-label={ar ? "أقسام قابلة للسحب" : "Swipeable categories"}
        onMouseEnter={pause}
        onMouseLeave={resumeSoon}
        onTouchStart={pause}
        onTouchEnd={resumeSoon}
        onFocus={pause}
        onBlur={resumeSoon}
      >
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="dd-cat-card">
            <span className="dd-cat-stage" aria-hidden="true">
              <span className="dd-cat-ring" />
              {c.orbit && c.orbit.length >= 3 ? (() => {
                // طلب المالك: ٦ كروت ظاهرة في الحلقة في نفس الوقت، وكل كارت بيبدّل
                // صورته من بوردة صور منتجات الباكدجات (كل صور المنتجات المختلفة)،
                // فالكل بيعدّي على الحلقة مع الوقت من غير ما العدد الظاهر يتغيّر.
                const pool = c.orbit!;
                const slots = Math.min(6, pool.length);
                const per = pool.length > slots ? 2 : 1;
                // مقاس الكارت ونصف قطر الحلقة على حسب عدد الكروت: ٦ كروت محتاجة
                // كروت أصغر ودايرة أوسع عشان مفيش كارتين يتلامسوا في أي نقطة من اللفة.
                const geo = slots >= 6
                  ? { wPx: 42, wCqw: 21.7, rPx: 78, rCqw: 37.7, front: 2.7, back: 0.6 }
                  : slots === 5
                    ? { wPx: 58, wCqw: 27, rPx: 64, rCqw: 32, front: 1.25, back: 0.75 }
                    : slots === 4
                      ? { wPx: 72, wCqw: 30, rPx: 58, rCqw: 26, front: 1.25, back: 0.75 }
                      : { wPx: 84, wCqw: 33, rPx: 50, rCqw: 22, front: 1.25, back: 0.75 };
                return (
                <span
                  className="dd-cat-orbit dd-cat-orbit--many dd-cat-orbit--pool"
                  aria-hidden="true"
                  // كل ما الصور تزيد: الصورة بتصغر شوية والدايرة بتكبر شوية، والمساحة
                  // كلها بتترفع فوق شريط الاسم عشان مفيش صورة تتقطع تحته.
                  // الحركة كانت بتكبّر الصورة فوق مقاس رسمها (المقاس الأساسي × ٢.٧)،
                  // فالمنتج الكبير كان بيتطلع ناعم. دلوقتي الصورة بترسم من الأول
                  // بالمقاس الكبير والحركة بتصغّرها بس، فمفيش تكبير فوق مقاس الرسم،
                  // والمقاس الظاهر في الآخر زي ما هو بالظبط.
                  style={{
                    ["--orb-w" as string]: `calc(min(${geo.wPx}px, ${geo.wCqw}cqw) * ${geo.front})`,
                    ["--orb-r" as string]: `min(${geo.rPx}px, ${geo.rCqw}cqw)`,
                    ["--orb-front" as string]: "1",
                    ["--orb-back" as string]: `${(geo.back / geo.front).toFixed(4)}`,
                    ["--orb-rm" as string]: `${(0.82 / geo.front).toFixed(4)}`,
                  }}
                >
                  {Array.from({ length: slots }, (_, i) => (
                    <span
                      key={i}
                      className="dd-orbit-arm"
                      style={{ ["--arm-d" as string]: `${(-(10.5 / slots) * i).toFixed(3)}s` }}
                    >
                      <span className="dd-orbit-pos">
                        <span className="dd-orbit-tub">
                          {Array.from({ length: per }, (_, k) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={k}
                              src={pool[(i + slots * k) % pool.length]}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="dd-orbit-img"
                              style={{ ["--swap-d" as string]: k === 0 ? "0s" : `-${(10.5 * k).toFixed(1)}s` }}
                            />
                          ))}
                        </span>
                      </span>
                    </span>
                  ))}
                </span>
                );
              })() : c.imgs && c.imgs.length > 1 ? (
                <span className="dd-cat-packs" aria-hidden="true">
                  {c.imgs.slice(0, 3).map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={src} alt="" loading="lazy" decoding="async" className="dd-cat-packimg" />
                  ))}
                </span>
              ) : c.img ? (
                <CategoryFit src={c.img} />
              ) : (
                <span className="dd-cat-letter">{c.label.trim().charAt(0)}</span>
              )}
              <span className="dd-cat-ground" />
            </span>
            <span className="dd-cat-foot">
              <span className="dd-cat-text">
                <strong>{c.label}</strong>
                {c.count !== null && (
                  // عدد المنتجات مش بيتعرض للعميل (طلب المالك 2026-12-28) — سايبينه
                  // لقارئ الشاشة بس، ومن غير أي مساحة في البلاطة، وبصياغة عدد صح.
                  <small className="sr-only">{productCount(c.count, lang)}</small>
                )}
              </span>
              <span className="dd-cat-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ar ? "M20 12H5" : "M4 12h15"} />
                  <path d={ar ? "m11 6-6 6 6 6" : "m13 6 6 6-6 6"} />
                </svg>
              </span>
            </span>
          </Link>
        ))}
      </div>
      <div className="dd-cat-progress" aria-hidden="true">
        <span
          className="dd-cat-progress-thumb"
          style={{
            width: `${progress.thumb}%`,
            transform: `translateX(${sign * (progress.thumb > 0 ? (progress.offset / progress.thumb) * 100 : 0)}%)`,
          }}
        />
      </div>
    </section>
  );
}
