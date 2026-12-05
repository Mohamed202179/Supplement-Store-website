"use client";
import { useEffect, useRef, useState } from "react";
// Counts up once when scrolled into view. Shows the final value without JS or with reduced motion.
export default function Counter({ to, decimals = 0, suffix = "", lang }: { to: number; decimals?: number; suffix?: string; lang: "ar" | "en" }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to);
  useEffect(() => {
    const el = ref.current; if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setV(0);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1600;
      const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setV(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    io.observe(el); return () => io.disconnect();
  }, [to]);
  const s = v.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return <span ref={ref} className="tabular-nums">{s}{suffix}</span>;
}
