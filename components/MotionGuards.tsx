"use client";
import { useEffect } from "react";

// حرّاس حركة خفيفة (فحص continue18):
// ١) الشرائط المتحركة (إعلان/ثقة/براندات) بتقف وهي بره الشاشة بدل ما
//    تفضل تحسب animation على الفاضي. الشكل والسرعة والاتجاه زي ما هما.
// ٢) تركيز الكيبورد جوه سكة أفقية (أقسام/أفضل مبيعات/باندلات) بيجيب
//    الكارت المركّز كله في العرض بدل ما يفضل معظمه مخفي بسبب snap.
export default function MotionGuards() {
  useEffect(() => {
    const seen = new WeakSet<Element>();
    const io = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          for (const e of entries) e.target.classList.toggle("dd-offscreen-paused", !e.isIntersecting);
        }, { threshold: 0.01 })
      : null;
    const SEL = ".dd-announce-track,.marquee-track,.dd-bm-track,.dd-cat-ring,.dd-deal-dot";
    const watch = (el: Element) => { if (!seen.has(el)) { seen.add(el); io?.observe(el); } };
    const scan = (rootNode: ParentNode) => { rootNode.querySelectorAll(SEL).forEach(watch); };
    scan(document);
    // فحص العقد المضافة بس (تخفيف 2026-12-30): مسح الصفحة كلها مع كل
    // تغيير DOM (سلة/بحث/كاروسيل) كان شغل متكرر على خيط الموبايل.
    const mo = new MutationObserver((records) => {
      if (!io) return;
      for (const r of records) r.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        if (n.matches(SEL)) watch(n);
        scan(n);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest) return;
      const rail = t.closest(".dd-cat-rail,.dd-pc-row,.dd-car-track,.dd-chip-rail");
      if (!rail) return;
      requestAnimationFrame(() => {
        // تمرير الكارت الحاوي نفسه مش رابط العنوان الـinline: snap كان
        // بيرجع السكة ويخلي الكارت مقصوص (continue21).
        const card = (t.closest(".dd-pc") as HTMLElement | null) ?? t;
        try { card.scrollIntoView({ block: "nearest", inline: rail.classList.contains("dd-chip-rail") ? "center" : "nearest", behavior: "auto" }); } catch { /* متصفح قديم */ }
      });
    };
    document.addEventListener("focusin", onFocusIn);
    return () => { io?.disconnect(); mo.disconnect(); document.removeEventListener("focusin", onFocusIn); };
  }, []);
  return null;
}
