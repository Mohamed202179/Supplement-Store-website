"use client";
import { useSearchParams } from "next/navigation";
import Filters from "./Filters";
import ProductCard from "./ProductCard";
import { useCatalog } from "./CatalogProvider";
import { listFrom } from "@/lib/data/query";
import { variantCards } from "@/lib/variantCards";
import { useTr, useTexts } from "./TextProvider";
import type { Lang } from "@/lib/types";

// Static-export version: filters and sorting run in the browser from the URL query string.
// flatVariants: صفحة «كل المنتجات» بس — كارت لكل نوع بدل كارت لكل مجموعة.
export default function Listing({ lang, category, flatVariants = false }: { lang: Lang; category?: string; flatVariants?: boolean }) {
  const tr = useTr();
  const texts = useTexts();
  const { products, categories } = useCatalog();
  const sp = useSearchParams();
  const stock = sp.get("stock");
  const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
  const source = flatVariants ? variantCards(products) : products;
  const r = listFrom(source, categories, { category, q: sp.get("q") || undefined, sort: sp.get("sort") || undefined, inStock: stock === "in", outOfStock: stock === "out", min: num("min"), max: num("max"), brands: sp.getAll("brand"), goals: sp.getAll("goal") });
  return (
    <Filters lang={lang} brands={r.brands} maxPrice={r.maxPrice} total={r.total} all={r.all}>
      {r.items.length === 0 ? <p className="py-20 text-center text-neutral-500">{tr("noResults", lang)}</p> : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{r.items.map((p, i) => <ProductCard key={p.id} p={p} lang={lang} texts={texts} priority={i === 0} prefetch={i < 4} />)}</div>
      )}
    </Filters>
  );
}
