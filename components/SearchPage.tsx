"use client";
import { useSearchParams } from "next/navigation";
import Listing from "./Listing";
import { useCatalog } from "./CatalogProvider";
import { useTr } from "./TextProvider";
import { num } from "@/lib/format";
import type { Lang } from "@/lib/types";
export default function SearchPage({ lang }: { lang: Lang }) {
  const tr = useTr();
  const { list } = useCatalog();
  const sp = useSearchParams();
  const q = (sp.get("q") || "").slice(0, 60);
  // العنوان بيعدّ اللي ظاهر فعلًا بعد الفلاتر (ماركة/سعر/توفر/هدف)،
  // مش كل نتائج البحث قبل الفلترة، والأرقام بأرقام اللغة زي باقي الموقع.
  const stock = sp.get("stock");
  const priceParam = (k: string) => {
    const n = sp.get(k) ? Number(sp.get(k)) : NaN;
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const n = list({
    q,
    inStock: stock === "in",
    outOfStock: stock === "out",
    min: priceParam("min"),
    max: priceParam("max"),
    brands: sp.getAll("brand"),
    goals: sp.getAll("goal"),
  }).total;
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-3xl font-black">{q.trim() ? `${num(n, lang)} ${lang === "ar" ? (n === 1 ? "نتيجة بحث عن" : n === 2 ? "نتيجتا بحث عن" : n <= 10 ? "نتائج بحث عن" : "نتيجة بحث عن") : n === 1 ? "result found for" : "results found for"} "${q.length > 40 ? `${q.slice(0, 40)}…` : q}"` : (lang === "ar" ? "كل المنتجات" : "All products")}</h1>
      <Listing lang={lang} />
    </div>
  );
}
