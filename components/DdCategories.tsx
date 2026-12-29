"use client";
import IntentLink from "./IntentLink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { productCount, arDisplayText } from "@/lib/format";
import { cardCandidates } from "@/lib/images";
import CategoryFit from "./CategoryFit";
import VariantImg from "./VariantImg";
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

// صورة واحدة في مدار «Bundles offers».
// - التحميل فوري بأولوية منخفضة: الصور كانت lazy، فالحركة بتبدأ وتبدّل قبل ما
//   بعض الصور توصل أصلًا، فخانات بتعدّي فاضية واللي بيجي عليها الدور ما بتظهرش.
// - حدود محتوى الصورة بتتقاس (شفاف/أبيض = هامش): المنتج الصغير جوه مربع
//   شفاف كبير بيتوسّط وبيكبر لحد سقف آمن، بدل ما يبان نقطة حتى وهو في المقدمة.
// - لو كل نسخ الصورة والأصل فشلوا، أو الصورة فاضية المحتوى، بيظهر بديل محلي
//   شفاف بدل خانة فاضية صامتة.
// نتيجة قياس حدود الصورة بتتخزن بمفتاحها: رجوع نفس الصورة في اللفة
// ما يعيدش مسح البكسلات على الخيط الرئيسي.
const orbitFitCache = new Map<string, string | undefined>();
// مرشح العرض نفسه (sizes=240px): ريتينا بيطلب w600 وDPR1 بيطلب w400،
// فالقياس والتحميل المسبق على نفس المقاس اللي هيتعرض، مش مقاس زائد.
export function orbitCandidate(url: string): string {
  const c = cardCandidates(url)[0] ?? url;
  return (typeof window !== "undefined" && window.devicePixelRatio >= 2) ? c : c.replace("-w600.webp", "-w400.webp");
}

function OrbitImage({ src, swapDelay, fallback }: { src: string; swapDelay: string; fallback: string }) {
  const [current, setCurrent] = useState(src);
  const [fit, setFit] = useState<string | undefined>(undefined);

  useEffect(() => { setCurrent(src); setFit(orbitFitCache.get(src)); }, [src]);

  useEffect(() => {
    if (orbitFitCache.has(current)) { setFit(orbitFitCache.get(current)); return; }
    let alive = true;
    const measureSrc = orbitCandidate(current);
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      try {
        const W = 160;
        const h = Math.max(1, Math.round((im.naturalHeight / im.naturalWidth) * W));
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(im, 0, 0, W, h);
        const data = ctx.getImageData(0, 0, W, h).data;
        let left = W, right = -1, top = h, bottom = -1, transparent = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            if (data[i + 3] < 16) transparent++;
            const bg = data[i + 3] < 16 || (data[i] >= 245 && data[i + 1] >= 245 && data[i + 2] >= 245);
            if (!bg) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
        if (!alive) return;
        if (right < 0 || bottom < 0) {
          if (current !== fallback) setCurrent(fallback);
          return;
        }
        const aspect = im.naturalWidth / im.naturalHeight;
        const displayW = aspect >= 1 ? 1 : aspect;
        const displayH = aspect >= 1 ? 1 / aspect : 1;
        const contentW = ((right - left + 1) / W) * displayW;
        const contentH = ((bottom - top + 1) / h) * displayH;
        const centerX = 0.5 + (((left + right + 1) / 2 / W) - 0.5) * displayW;
        const centerY = 0.5 + (((top + bottom + 1) / 2 / h) - 0.5) * displayH;
        const maxDim = Math.max(contentW, contentH);
        // صورة معتمة بخلفية بيضاء: التكبير هيكبّر المربع الأبيض نفسه على
        // الكارت الكحلي، فبتتساب بمقاسها لحد ما تتبدل بصورة شفافة فعلًا.
        const opaqueWhite = transparent / (W * h) < 0.01;
        if (!opaqueWhite && maxDim > 0 && maxDim < 0.8) {
          const scale = Math.min(1.45, 0.88 / maxDim);
          const dx = ((0.5 - centerX) * 100).toFixed(2);
          const dy = ((0.5 - centerY) * 100).toFixed(2);
          const fitValue = `translate(${dx}%, ${dy}%) scale(${scale.toFixed(3)})`;
          orbitFitCache.set(current, fitValue);
          setFit(fitValue);
        } else {
          orbitFitCache.set(current, undefined);
        }
      } catch {
        // CORS أو صيغة مش قابلة للقياس: الصورة بتتعرض زي ما هي.
      }
    };
    im.src = measureSrc;
    return () => { alive = false; };
  }, [current, fallback]);

  return (
    <VariantImg
      src={current}
      size="card"
      sizes="240px"
      eager
      className="dd-orbit-img"
      onFinalError={() => { if (current !== fallback) setCurrent(fallback); }}
      style={{
        ["--swap-d" as string]: swapDelay,
        ...(fit ? { transform: fit } : {}),
      }}
    />
  );
}

function OrbitImages({ pool }: { pool: string[] }) {
  // طلب المالك: ٦ صور ظاهرة في أي لحظة (الصغير ورا واللي بيجي عليها الدور
  // بتكبر قدام)، والنافذة بتلف على كل منتجات الكارت من غير سقف ١٢.
  // اللخبطة اللي حصلت: النافذة كانت بتتقدم كل ثانية فالست صور بيتبدلوا
  // كلهم في نفس اللحظة وهي بتلف — اللي قدام كبيرة بتتغير في مكانها، وقياس
  // حدود كل صورة بيتصفّر فالمقاسات بتقفز. الصح: كل صورة تفضل ثابتة في
  // خانتها وهي بتلف لحد ما تعدّي قدام، والجديدة تدخل بس في الخانة اللي
  // وصلت ورا فوق (نص اللفة، أصغر مقاس) — خانة واحدة كل ثانية، متزامنة مع
  // أنيميشن CSS نفسه (بنقرأ طوره) فمفيش انحراف بعد تبويب مخفي أو تحميل بطيء.
  const poolKey = pool.join("\n");
  const unique = useMemo(() => [...new Set(pool.filter(Boolean))], [poolKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const slots = Math.min(6, unique.length);
  const [displayed, setDisplayed] = useState<string[]>(() => unique.slice(0, slots));
  const displayedRef = useRef(displayed);
  const nextRef = useRef(slots);
  const armRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const swappedRef = useRef<(number | null)[]>([]);
  // الأوربت بيشتغل وهو ظاهر بس: برّه الشاشة أو تبويب مخفي المؤقت
  // والأنيميشن بيقفوا، فمفيش صور بتتحمل على الفاضي.
  const rootRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let intersecting = true;
    const update = () => setActive(intersecting && !document.hidden);
    const io = new IntersectionObserver(([e]) => { intersecting = e.isIntersecting; update(); }, { threshold: 0.05 });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);

  // القايمة اتغيرت (باندل اتعدل): نبدأ من الأول بنفس ترتيبها.
  useEffect(() => {
    const first = unique.slice(0, slots);
    displayedRef.current = first;
    setDisplayed(first);
    nextRef.current = slots;
    swappedRef.current = Array.from({ length: slots }, () => null);
  }, [unique, slots]);

  useEffect(() => {
    if (!active || unique.length <= slots) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tick = () => {
      if (document.hidden) return;
      for (let i = 0; i < slots; i++) {
        const arm = armRefs.current[i];
        if (!arm) continue;
        const anim = arm.getAnimations().find(
          (a) => (a as CSSAnimation).animationName === "dd-orbit-spin",
        );
        if (!anim || typeof anim.currentTime !== "number") continue;
        // currentTime لوحده واحد عند كل الخانات؛ الطور الحقيقي بيزيد عليه
        // تأخير الخانة السالب (كل خانة سابقة اللي بعدها بثانية في اللفة).
        const cycles = anim.currentTime / 6000 + i / slots;
        const phase = cycles - Math.floor(cycles);
        // نص اللفة = ورا فوق بأصغر مقاس. بنبدّل في أول ربع بعدها بس،
        // ومرة واحدة في كل لفة للخانة دي.
        if (phase < 0.5 || phase >= 0.75) continue;
        const swapKey = Math.floor(cycles - 0.5);
        if (swappedRef.current[i] === null) {
          // أول قراءة: الخانة أصلًا في منطقة التبديل، ما نبدّلهاش فجأة
          // بعد التحميل؛ دورها الجاي بعد لفة كاملة.
          swappedRef.current[i] = swapKey;
          continue;
        }
        if (swappedRef.current[i] === swapKey) continue;
        swappedRef.current[i] = swapKey;
        // الصورة الجاية في القايمة اللي مش ظاهرة دلوقتي في أي خانة،
        // فمفيش صورتين زي بعض ولا صورة بتتكرر قبل ما الكل يعدّي.
        let idx = nextRef.current % unique.length;
        let guard = 0;
        while (displayedRef.current.includes(unique[idx]) && guard < unique.length) {
          idx = (idx + 1) % unique.length;
          guard++;
        }
        if (guard >= unique.length) continue;
        nextRef.current = idx + 1;
        const next = displayedRef.current.slice();
        next[i] = unique[idx];
        displayedRef.current = next;
        setDisplayed(next);
      }
    };
    const id = window.setInterval(tick, 300);
    tick();
    return () => window.clearInterval(id);
  }, [unique, slots, active]);

  // تحميل مسبق للصورة الجاية بس، بنسختها الخفيفة اللي هتتعرض فعلًا
  // (مش الأصل الخام)، عشان ما تبانش فاضية لحظة دخولها ورا.
  useEffect(() => {
    if (!active || unique.length <= slots) return;
    let idx = nextRef.current % unique.length;
    let guard = 0;
    while (displayed.includes(unique[idx]) && guard < unique.length) {
      idx = (idx + 1) % unique.length;
      guard++;
    }
    if (guard >= unique.length) return;
    const im = new Image();
    im.src = orbitCandidate(unique[idx]);
  }, [displayed, unique, slots, active]);

  const geo = slots >= 6
    ? { wPx: 42, wCqw: 21.7, rPx: 78, rCqw: 37.7, front: 2.7, back: 0.6 }
    : slots === 5
      ? { wPx: 58, wCqw: 27, rPx: 64, rCqw: 32, front: 1.25, back: 0.75 }
      : slots === 4
        ? { wPx: 72, wCqw: 30, rPx: 58, rCqw: 26, front: 1.25, back: 0.75 }
        : { wPx: 84, wCqw: 33, rPx: 50, rCqw: 22, front: 1.25, back: 0.75 };

  return (
    <span
      ref={rootRef}
      className={`dd-cat-orbit dd-cat-orbit--many dd-cat-orbit--pool${active ? "" : " is-paused"}`}
      aria-hidden="true"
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
          ref={(el) => { armRefs.current[i] = el; }}
          className="dd-orbit-arm"
          style={{ ["--arm-d" as string]: `${(-(6 / slots) * i).toFixed(3)}s` }}
        >
          <span className="dd-orbit-pos">
            <span className="dd-orbit-tub">
              <OrbitImage
                src={displayed[i] ?? unique[i]}
                swapDelay="0s"
                fallback={`/dd-cards/bundles-tub-${(i % 3) + 1}.png`}
              />
            </span>
          </span>
        </span>
      ))}
    </span>
  );
}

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
    resume.current = window.setTimeout(() => {
      // الاستئناف ما يغلبش تركيز كيبورد أو hover لسه جوه السكة.
      const track = rail.current;
      if (track && (track.contains(document.activeElement) || track.matches(":hover"))) { resumeSoon(); return; }
      setPaused(false);
    }, 7000);
  };

  if (!cards.length) return null;
  const sign = ar ? -1 : 1;

  return (
    <section className="dd-cats">
      <div className="dd-cats-head">
        <h2>{title}</h2>
        <IntentLink prefetch={false} href={linkHref} className="dd-cats-link">
          {/* أي سهم محفوظ في نص الأدمن بيتمسح والسهم الصح بيترسم حسب اللغة */}
          {linkLabel.replace(/[←→]/g, "").trim()} <span aria-hidden="true">{ar ? "←" : "→"}</span>
        </IntentLink>
      </div>
      <div
        className="dd-cat-rail"
        ref={rail}
        role="region"
        aria-label={ar ? "أقسام قابلة للسحب" : "Swipeable categories"}
        onMouseEnter={pause}
        onMouseLeave={resumeSoon}
        onTouchStart={pause}
        onTouchEnd={resumeSoon}
        onTouchCancel={resumeSoon}
        onFocus={pause}
        onBlur={resumeSoon}
      >
        {cards.map((c) => (
          <IntentLink prefetch={false} key={c.href} href={c.href} className="dd-cat-card">
            <span className="dd-cat-stage" aria-hidden="true">
              <span className="dd-cat-ring" />
              {c.orbit && c.orbit.length >= 3 ? (
                <OrbitImages pool={c.orbit} />
              ) : c.imgs && c.imgs.length > 1 ? (
                <span className="dd-cat-packs" aria-hidden="true">
                  {c.imgs.slice(0, 3).map((src, i) => (
                    <VariantImg key={i} src={src} size="card" sizes="(min-width: 768px) 160px, 96px" className="dd-cat-packimg" />
                  ))}
                </span>
              ) : c.img ? (
                <CategoryFit src={c.img} alt={c.label} />
              ) : (
                <span className="dd-cat-letter" aria-hidden="true">{c.label.trim().charAt(0)}</span>
              )}
              <span className="dd-cat-ground" />
            </span>
            <span className="dd-cat-foot">
              <span className="dd-cat-text">
                <strong>{arDisplayText(c.label, lang)}</strong>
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
          </IntentLink>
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
