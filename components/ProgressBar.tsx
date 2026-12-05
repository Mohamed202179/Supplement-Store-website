"use client";
import { useEffect, useRef } from "react";
export default function ProgressBar() {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const f = () => { raf = 0; const h = document.documentElement; if (r.current) r.current.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)})`; };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    f(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on);
  }, []);
  return <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10"><div ref={r} className="h-full origin-[left_center] bg-brand-accent rtl:origin-[right_center]" style={{ transform: "scaleX(0)" }} /></div>;
}
