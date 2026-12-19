"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// كاروسيل الباكدجات زي القالب: الكروت بتتحرك بالكارت الكامل (مفيش كارت بيتعصر)،
// مع أسهم ونقط تحت. كل نقطة = كارت.
export default function BundleCarousel({ count, lang, children }: { count: number; lang: "ar" | "en"; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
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

  function go(i: number) {
    const t = track.current;
    if (!t) return;
    const target = Math.max(0, Math.min(count - 1, i));
    t.scrollTo({ left: (rtl ? -1 : 1) * target * stepSize(), behavior: "smooth" });
    setIdx(target);
  }

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const onScroll = () => {
      const s = stepSize();
      if (!s) return;
      const i = Math.min(count - 1, Math.max(0, Math.round(Math.abs(t.scrollLeft) / s)));
      setIdx((prev) => (prev === i ? prev : i));
    };
    t.addEventListener("scroll", onScroll, { passive: true });
    return () => t.removeEventListener("scroll", onScroll);
  }, [count]);

  return (
    <div className="dd-car">
      <div className="dd-car-track" ref={track}>
        {Array.isArray(children)
          ? children.map((c, i) => <div className="dd-car-slide" key={i}>{c}</div>)
          : <div className="dd-car-slide">{children}</div>}
      </div>
      <div className="dd-car-ctrl">
        <button type="button" className="dd-car-btn" onClick={() => go(idx - 1)} disabled={idx <= 0} aria-label={lang === "ar" ? "السابق" : "Previous"}>
          <Prev size={20} />
        </button>
        <div className="dd-car-dots">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              className="dd-car-dot"
              aria-current={i === idx ? "true" : undefined}
              aria-label={`${i + 1}`}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button type="button" className="dd-car-btn" onClick={() => go(idx + 1)} disabled={idx >= count - 1} aria-label={lang === "ar" ? "التالي" : "Next"}>
          <Next size={20} />
        </button>
      </div>
    </div>
  );
}
