import type { MetadataRoute } from "next";
import { store } from "@/lib/data";
import { loadBundles } from "@/lib/pricing";
import { SITE_URL } from "@/lib/seo";
import { getSiteContent } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // من غير base مطلق مفيش sitemap صالح: بنخفيه بدل روابط نسبية مكسورة.
  if (!SITE_URL) return [];
  const base = SITE_URL;
  const langs = ["ar", "en"] as const;
  const entry = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]): MetadataRoute.Sitemap => {
    const [pBase, pQuery] = path.split("?", 2);
    const suffix = `${pBase}/${pQuery ? `?${pQuery}` : ""}`;
    return langs.map((lang) => ({
      url: `${base}/${lang}${suffix}`,
      changeFrequency,
      priority,
      alternates: { languages: { ar: `${base}/ar${suffix}`, en: `${base}/en${suffix}`, "x-default": `${base}/ar${suffix}` } },
    }));
  };
  const [cats, { items }, bundles, site] = await Promise.all([store.getCategories(), store.listProducts({}), loadBundles(3600), getSiteContent()]);
  // قسم بلا منتجات صفحته «لا نتائج»: برّه الـsitemap لحد ما يتملي
  // (شرائح الواجهة زي ما هي، إخفاؤها قرار مالك). والآراء الفاضية كمان.
  const filledCats = cats.filter((c) => items.some((p) => p.categoryId === c.id));
  const all = [
    ...entry("", 1, "daily"),
    ...entry("/collections/all", 0.9, "daily"),
    // صفحات كل ماركة ليها منتجات في الكتالوج: ليها عنوان/canonical ذاتي
    // من continue20، وصفحة ماركة بمنتجين (MuscleTech) كانت برّه الـsitemap
    // بشرط «٣ منتجات فأكثر» فجوجل ما يكتشفهاش من هنا (فحص 2026-12-29:
    // ١٢ ماركة بس من حوالي ٣٥). الماركات الصغيرة أولوية أقل بس موجودة.
    ...Array.from(new Set(items.map((p) => p.brand).filter(Boolean)))
      .flatMap((b) => entry(`/collections/all?brand=${encodeURIComponent(b)}`,
        items.filter((p) => p.brand === b).length >= 3 ? 0.6 : 0.5, "weekly")),
    ...filledCats.flatMap((c) => entry(`/collections/${c.slug}`, 0.8, "daily")),
    ...items.flatMap((p) => entry(`/products/${p.slug}`, 0.8, "daily")),
    ...(bundles.length ? entry("/bundles", 0.7, "daily") : []),
    ...bundles.flatMap((b) => entry(`/bundles/${b.id}`, 0.7, "daily")),
    ...["about", "faq", "shipping", "returns", "terms", "privacy", "contact", ...(site.reviews.length ? ["reviews"] : [])].flatMap((s) => entry(`/${s}`, 0.4, "monthly")),
  ];
  // dedup بالرابط: slug مكرر في الكتالوج ما يعملش مداخل مكررة.
  const seen = new Set<string>();
  return all.filter((e) => (seen.has(e.url) ? false : (seen.add(e.url), true)));
}
