"use client";
import { useEffect, useRef, useState, Children } from "react";
// Auto-rotating hero slides (children = one node per slide). Swipe, dots, pauses when hidden.
export default function HeroShowcase({ children }: { children: React.ReactNode }) {
  const slides = Children.toArray(children);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const x0 = useRef(0);
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setI((n) => (n + 1) % slides.length); }, 4200);
    return () => clearInterval(id);
  }, [paused, slides.length]);
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 40) setI((n) => (n + (d < 0 ? 1 : -1) + slides.length) % slides.length); }}>
      <div className="grid">{slides.map((s, k) => <div key={k} className={`hero-slide ${k === i ? "on" : ""}`} aria-hidden={k !== i}>{s}</div>)}</div>
      <div className="mt-4 flex justify-center gap-2">{slides.map((_, k) => <button key={k} aria-label={`slide ${k + 1}`} onClick={() => setI(k)} className={`dot ${k === i ? "on" : ""}`} />)}</div>
    </div>
  );
}
