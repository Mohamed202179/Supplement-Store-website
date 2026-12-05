"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
// Scroll reveal for every `.rv` element and every direct child of `.stagger`.
export default function MotionInit() {
  const path = usePathname();
  useEffect(() => {
    const sel = ".rv:not(.in), .stagger > *:not(.in)";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      document.querySelectorAll(sel).forEach((e) => e.classList.add("in")); return;
    }
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        const el = e.target as HTMLElement;
        el.style.transitionDelay = `${Math.min(i++, 6) * 80}ms`;
        el.classList.add("in"); io.unobserve(el);
        setTimeout(() => { el.style.transitionDelay = ""; }, 1100);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    const seen = new WeakSet<Element>();
    const scan = () => document.querySelectorAll(sel).forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    const safety = setTimeout(() => document.querySelectorAll(sel).forEach((e) => e.classList.add("in")), 6000);
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(safety); };
  }, [path]);
  return null;
}
