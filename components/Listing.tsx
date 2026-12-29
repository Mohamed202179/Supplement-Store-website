"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Filters from "./Filters";
import ProductCard from "./ProductCard";
import { useCatalog } from "./CatalogProvider";
import { listFrom } from "@/lib/data/query";
import { variantCards } from "@/lib/variantCards";
import { useTr, useTexts } from "./TextProvider";
import { num as fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/types";

// أقصى عدد كروت في «وصل حديثًا» (كل المنتجات مرتّبة بالأحدث).
const NEWEST_LIMIT = 45;
// «حمّل المزيد»: ٨ كروت بس كل مرة (قرار المالك 2026-12-28) — أول تحميل أخف
// وأسرع، والعميل يقدر يوصل لآخر الصفحة والفوتر من غير ١٧٠ كارت مرة واحدة.
// الفلاتر والبحث والفرز زي ما هما: بيشتغلوا على القايمة كلها الأول، وبعدين
// العرض بيزيد ٨ في ٨. أي تغيير فلتر/بحث/فرز بيرجّع العرض لأول ٨.
const PAGE_SIZE = 8;
// Static-export version: filters and sorting run in the browser from the URL query string.
// flatVariants: صفحة «كل المنتجات» بس — كارت لكل نوع بدل كارت لكل مجموعة.
export default function Listing({ lang, category, flatVariants = false }: { lang: Lang; category?: string; flatVariants?: boolean }) {
  const tr = useTr();
  const texts = useTexts();
  const { products, categories } = useCatalog();
  const sp = useSearchParams();
  const path = usePathname();
  const stock = sp.get("stock");
  const num = (k: string) => { const n = sp.get(k) ? Number(sp.get(k)) : NaN; return Number.isFinite(n) && n >= 0 ? n : undefined; };
  const source = flatVariants ? variantCards(products) : products;
  const r = listFrom(source, categories, { category, q: (sp.get("q") || "").slice(0, 60) || undefined, sort: sp.get("sort") || undefined, inStock: stock === "in", outOfStock: stock === "out", min: num("min"), max: num("max"), brands: sp.getAll("brand"), goals: sp.getAll("goal") });
  // «وصل حديثًا» (كل المنتجات مرتّبة بالأحدث) بيقف عند ٤٥ كارت — كل كارت منتج
  // بيشوفه ويقدر يدوس عليه.
  // حد الأحدث للعرض غير المفلتر بس: أي فلتر (ماركة/هدف/مخزون/سعر) يلغيه
  // عشان العدد ما يبقاش مضللًا.
  const newestView = flatVariants && !category && !sp.get("q") && (sp.get("sort") || "") === "created-descending"
    && !sp.getAll("brand").length && !sp.getAll("goal").length && !stock && !sp.get("min") && !sp.get("max");
  const items = newestView ? r.items.slice(0, NEWEST_LIMIT) : r.items;
  const total = newestView ? items.length : r.total;
  const all = newestView ? Math.min(r.all, NEWEST_LIMIT) : r.all;
  // مفتاح الفلاتر الحالي: أي تغيير فيه بيرجّع عدد المعروض لأول صفحة.
  const filterKey = `${category ?? ""}|${flatVariants ? "flat" : "grouped"}|${sp.toString()}`;
  const [visible, setVisible] = useState(PAGE_SIZE);
  // الرجوع من منتج ما يضيّعش مكان العميل: عدد المعروض بيتحفظ في الجلسة
  // بمفتاح المسار+الفلاتر وبيسترجع قبل الرسم، فاستعادة سكرول المتصفح
  // تلاقي نفس ارتفاع الصفحة. تغيير فلتر جديد مفتاحه جديد فيبدأ من ٨.
  // مفتاح الجلسة بصمة قصيرة مش نص البحث الخام: بحث العميل ما يفضلش
  // مكتوبًا في sessionStorage، ونفس الفلاتر ترجع لنفس العدد.
  let hash = 5381;
  const keySource = `${path ?? ""}|${filterKey}`;
  for (let i = 0; i < keySource.length; i++) hash = ((hash << 5) + hash + keySource.charCodeAt(i)) >>> 0;
  const visibleKey = `dd-visible:${hash.toString(36)}`;
  useLayoutEffect(() => {
    let stored = 0;
    try { stored = Number(sessionStorage.getItem(visibleKey)) || 0; } catch { /* ignore */ }
    setVisible(stored >= PAGE_SIZE ? Math.min(stored, 400) : PAGE_SIZE);
  }, [visibleKey]);
  const shown = items.slice(0, visible);
  const hasMore = visible < items.length;
  const statusRef = useRef<HTMLParagraphElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  return (
    <Filters lang={lang} brands={r.brands} maxPrice={r.maxPrice} total={total} all={all} availableGoals={Array.from(new Set(products.flatMap((p) => p.goals)))}>
      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="mb-4 text-neutral-500">{tr("noResults", lang)}</p>
          {(() => {
            // المسح بيحافظ على سياق القسم/البحث: بيشيل باراميترات الفلترة
            // بس ويرجع لنفس الصفحة، بدل ما يرمي العميل على «كل المنتجات».
            const hasFilters = ["stock", "brand", "goal", "min", "max"].some((k) => sp.get(k));
            const keep = new URLSearchParams();
            if (hasFilters) { const q = sp.get("q"); if (q) keep.set("q", q); const sort = sp.get("sort"); if (sort) keep.set("sort", sort); }
            const href = hasFilters || sp.get("q") ? `${path}${keep.toString() ? `?${keep.toString()}` : ""}` : `/${lang}/collections/all`;
            const label = hasFilters ? (lang === "ar" ? "امسح الفلاتر" : "Clear filters") : (lang === "ar" ? "شوف كل المنتجات" : "Browse all products");
            return <a href={href} className="btn btn-primary">{label}</a>;
          })()}
        </div>
      ) : (
        <>
<div ref={gridRef} className="stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{shown.map((p, i) => <ProductCard key={p.id} p={p} lang={lang} texts={texts} priority={i < 2 /* أول صف موبايل بأولوية عالية، والباقي lazy */} prefetch={i < 4 ? undefined : false} />)}</div>
          <div className="mt-8 grid justify-items-center gap-2">
            <p ref={statusRef} tabIndex={-1} className="text-sm text-neutral-500 outline-none" aria-live="polite">
              {lang === "ar"
                ? `عرض ${fmtNum(shown.length, lang)} من ${fmtNum(items.length, lang)} منتج`
                : `Showing ${fmtNum(shown.length, lang)} of ${fmtNum(items.length, lang)} products`}
            </p>
            {hasMore && (
              <button type="button" className="btn btn-primary min-w-52" onClick={() => {
                const next = visible + PAGE_SIZE;
                const firstNew = visible;
                setVisible(next);
                // تركيز الكيبورد يروح لأول كارت جديد بدل ما يفضل تحت
                // الكروت الجديدة وTab يتجاوزها (continue20).
                requestAnimationFrame(() => {
                  // روابط العناوين بس: الكارت فيه ٢-٣ روابط، فعدّ كل
                  // الروابط كان بيوقع التركيز على كارت قديم (continue21).
                  const titles = gridRef.current?.querySelectorAll(".dd-pc-title a");
                  const target = titles?.[firstNew] as HTMLElement | undefined;
                  if (target) target.focus({ preventScroll: false });
                  else statusRef.current?.focus();
                });
                try { sessionStorage.setItem(visibleKey, String(next)); } catch { /* ignore */ }
              }}>
                {tr("loadMore", lang)}
              </button>
            )}
          </div>
        </>
      )}
    </Filters>
  );
}
