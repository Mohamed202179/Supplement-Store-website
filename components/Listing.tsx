"use client";
import { useSearchParams } from "next/navigation";
import Filters from "./Filters";
import ProductCard from "./ProductCard";
import { useCatalog } from "./CatalogProvider";
import { listFrom } from "@/lib/data/query";
import { variantCards } from "@/lib/variantCards";
import { useTr, useTexts } from "./TextProvider";
import type { Lang } from "@/lib/types";

// أقصى عدد كروت في «وصل حديثًا» (كل المنتجات مرتّبة بالأحدث).
const NEWEST_LIMIT = 45;
// Static-export version: filters and sorting run in the browser from the URL query string.
// flatVariants: صفحة «كل المنتجات» بس — كارت لكل نوع بدل كارت لكل مجموعة.
export default function Listing({ lang, category, flatVariants = false }: { lang: Lang; category?: string; flatVariants?: boolean }) {
  const tr = useTr();
  const texts = useTexts();
  const { products, categories } = useCatalog();
  const sp = useSearchParams();
  const stock = sp.get("stock");
  const num = (k: string) => { const n = sp.get(k) ? Number(sp.get(k)) : NaN; return Number.isFinite(n) ? n : undefined; };
  const source = flatVariants ? variantCards(products) : products;
  const r = listFrom(source, categories, { category, q: sp.get("q") || undefined, sort: sp.get("sort") || undefined, inStock: stock === "in", outOfStock: stock === "out", min: num("min"), max: num("max"), brands: sp.getAll("brand"), goals: sp.getAll("goal") });
  // «وصل حديثًا» (كل المنتجات مرتّبة بالأحدث) بيقف عند ٤٥ كارت — كل كارت منتج
  // بيشوفه ويقدر يدوس عليه. صفحة «كل المنتجات» من غير الترتيب ده بتفضل كاملة،
  // والأقسام زي ما هي.
  const newestView = flatVariants && !category && !sp.get("q") && (sp.get("sort") || "") === "created-descending";
  const items = newestView ? r.items.slice(0, NEWEST_LIMIT) : r.items;
  const total = newestView ? items.length : r.total;
  const all = newestView ? Math.min(r.all, NEWEST_LIMIT) : r.all;
  return (
    <Filters lang={lang} brands={r.brands} maxPrice={r.maxPrice} total={total} all={all} availableGoals={Array.from(new Set(products.flatMap((p) => p.goals)))}>
      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="mb-4 text-neutral-500">{tr("noResults", lang)}</p>
          <a href={`/${lang}/collections/all`} className="btn btn-primary">{lang === "ar" ? "شوف كل المنتجات" : "Browse all products"}</a>
        </div>
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} p={p} lang={lang} texts={texts} priority={i < 2 /* أول صف موبايل بأولوية عالية، والباقي lazy */} prefetch={i < 4} />)}</div>
      )}
    </Filters>
  );
}
