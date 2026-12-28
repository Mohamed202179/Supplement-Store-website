"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { num } from "@/lib/format";

// كاروسيل الباكدجات زي القالب: الكروت بتتحرك بالكارت الكامل (مفيش كارت بيتعصر)،
// مع أسهم ونقط تحت. كل نقطة = مشهد (موضع سكرول فعلي) مش كارت: على الديسكتوب
// بيبان ٣ كروت مرة واحدة فأقصى سكرول خطوتين مع ٥ كروت، ولو النقط بعدد الكروت
// الأسهم بتضغط على الفاضي في الآخر (اتقاس ٢٠٢٦-١٢-٢٨: ٤ ضغطات ميتة).
export default function BundleCarousel({ count, lang, children }: { count: number; lang: "ar" | "en"; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [maxIdx, setMaxIdx] = useState(Math.max(0, count - 1));
  const rtl = lang === "ar";
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;

  function stepSize() {
    const t = track.current;
    const first = t?.children[0] as HTMLElement | undefined;
    if (!t || !first) return 0;
    const gap = parseFloat(getComputedStyle(t).columnGap || "0") || 0;
    return first.getBoundingClientRect().width + gap;
  }

  // أقصى موضع فعلي = أقصى سكرول / الخطوة، متقرب لفوق عشان آخر مشهد
  // (خطوة ناقصة عند الحد) يبقى له نقطة ويوصله السهم.
  function measureMax() {
    const t = track.current;
    const s = stepSize();
    if (!t || !s) return Math.max(0, count - 1);
    const maxScroll = Math.max(0, t.scrollWidth - t.clientWidth);
    return Math.max(0, Math.min(count - 1, Math.ceil(maxScroll / s - 0.01)));
  }

  function go(i: number) {
    const t = track.current;
    if (!t) return;
    const max = measureMax();
    setMaxIdx(max);
    const target = Math.max(0, Math.min(max, i));
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    t.scrollTo({ left: (rtl ? -1 : 1) * target * stepSize(), behavior: reduced ? "auto" : "smooth" });
    setIdx(target);
  }

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    // تجميع القياس في rAF: أحداث سكرول كتيرة في فريم واحد = قياس واحد.
    let syncRaf = 0;
    const syncNow = () => {
      syncRaf = 0;
      const max = measureMax();
      setMaxIdx(max);
      const s = stepSize();
      if (!s) return;
      const i = Math.min(max, Math.max(0, Math.round(Math.abs(t.scrollLeft) / s)));
      setIdx((prev) => (prev === i ? prev : i));
    };
    const sync = () => { if (!syncRaf) syncRaf = requestAnimationFrame(syncNow); };
    syncNow();
    // القياس الأول ممكن يسبق اكتمال التخطيط/الخطوط فالنقط تفضل بعدد الكروت؛
    // إعادة قياس بعد فريم وبعد لحظة بتظبطها من غير ما المستخدم يضغط حاجة.
    const raf = requestAnimationFrame(sync);
    const timers = [setTimeout(sync, 350), setTimeout(sync, 1200)];
    document.fonts?.ready.then(sync).catch(() => {});
    t.addEventListener("scroll", sync, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(t);
    window.addEventListener("resize", sync);
    return () => {
      if (syncRaf) cancelAnimationFrame(syncRaf);
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      t.removeEventListener("scroll", sync);
      ro?.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [count]);

  return (
    <div className="dd-car">
      <div className="dd-car-track" ref={track} role="region" aria-label={lang === "ar" ? "الباكدجات" : "Bundles"}>
        {Array.isArray(children)
          ? children.map((c, i) => <div className="dd-car-slide" key={i}>{c}</div>)
          : <div className="dd-car-slide">{children}</div>}
      </div>
      {maxIdx > 0 && (
      <div className="dd-car-ctrl">
        <button type="button" className="dd-car-btn" onClick={() => go(idx - 1)} disabled={idx <= 0} aria-label={lang === "ar" ? "السابق" : "Previous"}>
          <Prev size={20} />
        </button>
        <div className="dd-car-dots">
          {Array.from({ length: maxIdx + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              className="dd-car-dot"
              aria-current={i === idx ? "true" : undefined}
              aria-label={lang === "ar" ? `عرض الباكدجات ${num(i + 1, lang)} من ${num(maxIdx + 1, lang)}` : `Bundles view ${i + 1} of ${maxIdx + 1}`}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button type="button" className="dd-car-btn" onClick={() => go(idx + 1)} disabled={idx >= maxIdx} aria-label={lang === "ar" ? "التالي" : "Next"}>
          <Next size={20} />
        </button>
      </div>
      )}
    </div>
  );
}
