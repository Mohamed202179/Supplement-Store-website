"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { goals as G } from "@/lib/i18n";
import { useTr } from "./TextProvider";
import { trapTab } from "./useFocusTrap";
import { money, num } from "@/lib/format";
import type { Lang } from "@/lib/types";

export const SORTS: [string, "s_featured" | "s_best" | "s_pa" | "s_pd" | "s_az" | "s_new"][] = [
  ["featured", "s_featured"], ["best-selling", "s_best"], ["price-ascending", "s_pa"], ["price-descending", "s_pd"], ["title-ascending", "s_az"], ["created-descending", "s_new"],
];

export default function Filters({ lang, brands, maxPrice, total, all, availableGoals, children }: { lang: Lang; brands: string[]; maxPrice: number; total: number; all: number; availableGoals?: string[]; children: React.ReactNode }) {
  const tr = useTr();
  const sp = useSearchParams(); const router = useRouter(); const path = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  // الشريط العايم تحت بيظهر فيه زر الفلتر في الصفحات دي، وبيفتح نفس اللوحة دي
  useEffect(() => {
    document.documentElement.dataset.ddFilter = "1";
    window.dispatchEvent(new Event("dd:filter-available"));
    const openSheet = () => setOpen(true);
    window.addEventListener("dd:filter", openSheet);
    return () => {
      delete document.documentElement.dataset.ddFilter;
      window.dispatchEvent(new Event("dd:filter-unavailable"));
      window.removeEventListener("dd:filter", openSheet);
    };
  }, []);
  const get = (k: string) => sp.getAll(k);
  // أحدث params في ref: تبديل فلترين بسرعة قبل اكتمال navigation ما يفقدش الأول.
  const paramsRef = useRef(sp.toString());
  useEffect(() => { paramsRef.current = sp.toString(); }, [sp]);
  const push = (mut: (p: URLSearchParams) => void) => { const p = new URLSearchParams(paramsRef.current); mut(p); paramsRef.current = p.toString(); router.push(`${path}?${p.toString()}`, { scroll: false }); };
  const toggle = (k: string, v: string) => push((p) => { const cur = p.getAll(k); p.delete(k); (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).forEach((x) => p.append(k, x)); });
  const VALID_SORTS = ["featured", "relevance", "best-selling", "created-descending", "price-ascending", "price-descending", "title-ascending"];
  const sortParam = sp.get("sort") || "";
  const sort = VALID_SORTS.includes(sortParam) && (sortParam !== "relevance" || sp.get("q")) ? sortParam : (sp.get("q") ? "relevance" : "featured");
  const rawMax = Number(sp.get("max"));
  const max = sp.get("max") && Number.isFinite(rawMax) ? Math.min(maxPrice, Math.max(0, rawMax)) : maxPrice;
  const rawMinParam = Number(sp.get("min"));
  const min = sp.get("min") && Number.isFinite(rawMinParam) ? Math.min(maxPrice, Math.max(0, rawMinParam)) : 0;
  // السلايدر بيتحرك محليًا والرابط بيتحدث عند ما العميل يسيبه، مش مع كل خطوة
  const [slider, setSlider] = useState<number | null>(null);
  const shownMax = slider ?? max;
  const [minSlider, setMinSlider] = useState<number | null>(null);
  const shownMin = Math.min(minSlider ?? min, shownMax);
  const lastCommit = useRef<{ v: number; at: number } | null>(null);
  const commitValue = (v: number) => {
    setSlider(null);
    const now = Date.now();
    if (lastCommit.current?.v === v && now - lastCommit.current.at < 1000) return;
    lastCommit.current = { v, at: now };
    push((p) => v >= maxPrice ? p.delete("max") : p.set("max", String(v)));
  };
  const commitMin = (v: number) => {
    setMinSlider(null);
    push((p) => v <= 0 ? p.delete("min") : p.set("min", String(Math.min(v, shownMax))));
  };
  const minTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitMinSlider = () => { if (minTimer.current) { clearTimeout(minTimer.current); minTimer.current = null; } if (minSlider === null) return; commitMin(minSlider); };
  const commitMinSoon = () => { if (minSlider === null) return; const v = minSlider; if (minTimer.current) clearTimeout(minTimer.current); minTimer.current = setTimeout(() => { minTimer.current = null; commitMin(v); }, 600); };
  const sliderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitSlider = () => { if (sliderTimer.current) { clearTimeout(sliderTimer.current); sliderTimer.current = null; } if (slider === null) return; commitValue(slider); };
  // الكيبورد: كل خطوة سهم كانت بتدفع رابط جديد في تاريخ المتصفح. بنستنى
  // العميل يقف لحظة (أو يسيب السلايدر) وبعدين نلتزم مرة واحدة.
  const commitSliderSoon = () => { if (slider === null) return; const v = slider; if (sliderTimer.current) clearTimeout(sliderTimer.current); sliderTimer.current = setTimeout(() => { sliderTimer.current = null; commitValue(v); }, 600); };
  useEffect(() => () => { if (sliderTimer.current) clearTimeout(sliderTimer.current); if (minTimer.current) clearTimeout(minTimer.current); }, []);
  useEffect(() => {
    if (!open) return;
    // التركيز يدخل الدرج عند الفتح ويرجع لزرار الفلاتر عند القفل،
    // بدل ما يفضل ورا الطبقة المعتمة والكيبورد يمشي في الصفحة اللي وراها.
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const trap = trapTab(drawerRef);
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); trap(e); };
    window.addEventListener("keydown", f);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener("keydown", f); prevFocus?.focus?.(); };
  }, [open]);

  const tags: { k: string; v: string; label: string }[] = [];
  if (sp.get("stock") === "in") tags.push({ k: "stock", v: "in", label: `${tr("availability", lang)}: ${tr("inStock", lang)}` });
  if (sp.get("stock") === "out") tags.push({ k: "stock", v: "out", label: `${tr("availability", lang)}: ${tr("outOfStock", lang)}` });
  Array.from(new Set(get("brand"))).forEach((b) => tags.push({ k: "brand", v: b, label: b }));
  Array.from(new Set(get("goal"))).forEach((g) => tags.push({ k: "goal", v: g, label: G[g]?.[lang] ?? g }));
  // العربي بكلمات مش رموز: ≥/≤ بتتميرر بصريًا في RTL فبتتقرأ عكس معناها.
  const rawMin = Number(sp.get("min"));
  const minOk = Boolean(sp.get("min")) && Number.isFinite(rawMin) && rawMin > 0 && rawMin <= maxPrice;
  const maxOk = Boolean(sp.get("max")) && Number.isFinite(rawMax) && rawMax >= 0 && rawMax < maxPrice;
  // رابط يدوي متناقض (min أكبر من max أو max فوق أعلى سعر) ما يعرضش
  // شريحة فلتر مضللة؛ السلايدر نفسه أصلًا بيقصّ القيم على المدى الحقيقي.
  if (minOk && (!maxOk || rawMin <= rawMax)) tags.push({ k: "min", v: sp.get("min")!, label: lang === "ar" ? `${tr("price", lang)} من ${money(rawMin, lang)}` : `${tr("price", lang)} ≥ ${money(rawMin, lang)}` });
  if (maxOk && (!minOk || rawMin <= rawMax)) tags.push({ k: "max", v: sp.get("max")!, label: lang === "ar" ? `${tr("price", lang)} لحد ${money(rawMax, lang)}` : `${tr("price", lang)} ≤ ${money(rawMax, lang)}` });
  const clearAll = () => push((p) => { ["stock", "brand", "goal", "min", "max"].forEach((k) => p.delete(k)); });
  const rm = (t: { k: string; v: string }) => push((p) => { if (t.k === "brand" || t.k === "goal") { const cur = p.getAll(t.k).filter((x) => x !== t.v); p.delete(t.k); cur.forEach((x) => p.append(t.k, x)); } else p.delete(t.k); });

  // بحث صفر نتائج من الأصل (all=0): الفلاتر منحلّة (سعر ٠–٠ وماركة فاضية)
  // فبتتخفى هي والترتيب؛ صفر بعد فلترة (all>0) اللوحة تفضل قابلة للتعديل.
  const degenerate = all === 0;
  // بحث صفر نتائج: لوحة الفلاتر degenerate فزر الفلتر في الدوك كان
  // ظاهر وميت — بيختفي لحد ما ترجع نتائج (continue20).
  useEffect(() => {
    if (degenerate) {
      delete document.documentElement.dataset.ddFilter;
      window.dispatchEvent(new Event("dd:filter-unavailable"));
    } else {
      document.documentElement.dataset.ddFilter = "1";
      window.dispatchEvent(new Event("dd:filter-available"));
    }
  }, [degenerate]);
  const panel = (
    <div className="space-y-6 text-sm">
      <div>
        <h2 className="mb-2 text-sm font-extrabold">{tr("availability", lang)}</h2>
        {(["in", "out"] as const).map((v) => (
          <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2 py-2">
            <input type="checkbox" className="h-4 w-4 accent-[var(--brand-600)]" checked={sp.get("stock") === v} onChange={() => push((p) => p.get("stock") === v ? p.delete("stock") : p.set("stock", v))} />
            {tr(v === "in" ? "inStock" : "outOfStock", lang)}
          </label>
        ))}
      </div>
      <div>
        <h2 className="mb-2 text-sm font-extrabold">{tr("price", lang)}</h2>
        <label className="mb-1 block text-xs font-bold text-neutral-500">{lang === "ar" ? "من" : "From"}</label>
        <input type="range" dir="ltr" min={0} max={maxPrice} step={50} value={shownMin} aria-label={lang === "ar" ? "أقل سعر" : "Minimum price"} aria-valuetext={money(shownMin, lang)} className="w-full accent-[var(--brand-600)]" onChange={(e) => setMinSlider(Math.min(Number(e.target.value), shownMax))} onPointerUp={commitMinSlider} onPointerCancel={commitMinSlider} onKeyUp={commitMinSoon} onBlur={commitMinSlider} />
        <label className="mb-1 mt-2 block text-xs font-bold text-neutral-500">{lang === "ar" ? "لحد" : "Up to"}</label>
        <input type="range" dir="ltr" min={0} max={maxPrice} step={50} value={shownMax} aria-label={lang === "ar" ? "أقصى سعر" : "Maximum price"} aria-valuetext={money(shownMax, lang)} className="w-full accent-[var(--brand-600)]" onChange={(e) => setSlider(Math.max(Number(e.target.value), shownMin))} onPointerUp={commitSlider} onPointerCancel={commitSlider} onKeyUp={commitSliderSoon} onBlur={commitSlider} />
        <div dir="ltr" className="flex justify-between gap-2 px-1 text-xs leading-5 text-neutral-500"><bdi dir={lang === "ar" ? "rtl" : "ltr"} className="shrink-0 whitespace-nowrap">{money(shownMin, lang)}</bdi><bdi dir={lang === "ar" ? "rtl" : "ltr"} className="shrink-0 whitespace-nowrap">{money(shownMax, lang)}</bdi></div>
      </div>
      <div>
        <h2 className="mb-2 text-sm font-extrabold">{tr("brandL", lang)}</h2>
        {brands.map((b) => <label key={b} className="flex min-h-11 cursor-pointer items-center gap-2 py-2"><input type="checkbox" className="h-4 w-4 accent-[var(--brand-600)]" checked={get("brand").includes(b)} onChange={() => toggle("brand", b)} />{b}</label>)}
      </div>
      {/* قسم الهدف بيظهر بس لو فيه منتجات مربوطة بأهداف فعلًا، وإلا أي اختيار = صفر نتائج */}
      {(!availableGoals || availableGoals.length > 0) && (
      <div>
        <h2 className="mb-2 text-sm font-extrabold">{tr("goal", lang)}</h2>
        {Object.entries(G).filter(([k]) => !availableGoals || availableGoals.includes(k)).map(([k, v]) => <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 py-2"><input type="checkbox" className="h-4 w-4 accent-[var(--brand-600)]" checked={get("goal").includes(k)} onChange={() => toggle("goal", k)} />{v[lang]}</label>)}
      </div>
      )}
    </div>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {!degenerate && <button className="btn btn-outline py-2 lg:hidden" aria-expanded={open} aria-controls="dd-filters-drawer" onClick={() => setOpen(true)}><SlidersHorizontal size={16} />{tr("filter", lang)}</button>}
        {/* عدد المنتجات مش بيتعرض للعميل (طلب المالك 2026-12-28). سايبينه لقارئ الشاشة
            بس عشان التنبيه بالنتايج يفضل شغال، ومن غير أي مساحة في الصفحة. */}
        <p aria-live="polite" className="sr-only">{total === all ? `${num(all, lang)} ${tr("products", lang)}` : `${num(total, lang)} ${tr("of", lang)} ${num(all, lang)} ${tr("products", lang)}`}</p>
        {!degenerate && <label className="ms-auto flex items-center gap-2 text-sm">
          <span className="hidden sm:inline">{tr("sort", lang)}</span>
          <select aria-label={tr("sort", lang)} value={sort} onChange={(e) => push((p) => p.set("sort", e.target.value))} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base font-semibold">
            {sp.get("q") && <option value="relevance">{lang === "ar" ? "الأكثر صلة" : "Relevance"}</option>}
            {SORTS.map(([v, k]) => <option key={v} value={v}>{tr(k, lang)}</option>)}
          </select>
        </label>}
      </div>
      {tags.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {tags.map((t, ti) => <button key={t.k + t.v} data-filter-chip aria-label={`${lang === "ar" ? "إزالة فلتر" : "Remove filter"}: ${t.label}`} onClick={() => { rm(t); requestAnimationFrame(() => { const chips = document.querySelectorAll<HTMLElement>("[data-filter-chip]"); (chips[Math.min(ti, chips.length - 1)] ?? document.querySelector<HTMLElement>("[data-clear-filters]"))?.focus(); }); }} className="flex min-h-11 items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold hover:bg-neutral-200">{t.label}<X size={12} /></button>)}
          <button data-clear-filters onClick={clearAll} className="flex min-h-11 items-center px-1 text-xs font-bold underline">{tr("removeAll", lang)}</button>
        </div>
      )}
      {/* صفر نتائج: لوحة الفلاتر والزرار يفضلوا ظاهرين وقابلين للتعديل،
          بدل ما العميل يلاقي حالة فراغ بس وما يعرفش يعدّل السعر/الماركة.
          الماركات وأقصى سعر محسوبين من القائمة قبل الفلترة فمش فاضيين. */}
      <div className={degenerate ? "" : "grid gap-8 lg:grid-cols-[240px_1fr]"}>
      {!degenerate && <aside className="hidden lg:block">{panel}</aside>}
      <div>{children}</div>
      </div>
      {open && !degenerate && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div ref={drawerRef} id="dd-filters-drawer" role="dialog" aria-modal="true" aria-label={tr("filter", lang)} className="drawer absolute inset-y-0 start-0 w-80 max-w-[90%] overflow-y-auto bg-white p-5" style={{ ["--from" as string]: lang === "ar" ? "100%" : "-100%" }}>
            <div className="mb-4 flex items-center justify-between"><b className="text-lg">{tr("filter", lang)}</b><button ref={closeRef} aria-label={lang === "ar" ? "إغلاق الفلاتر" : "Close filters"} className="flex min-h-11 min-w-11 items-center justify-center p-2" onClick={() => setOpen(false)}><X /></button></div>
            {panel}
            <button className="btn btn-primary mt-6 w-full" onClick={() => setOpen(false)}>{lang === "ar" ? "اعرض النتائج" : "Show results"}</button>
          </div>
        </div>
      )}
    </>
  );
}
