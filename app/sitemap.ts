import type { MetadataRoute } from "next";
import { store } from "@/lib/data";
import { loadBundles } from "@/lib/pricing";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL || "";
  const langs = ["ar", "en"] as const;
  const entry = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]): MetadataRoute.Sitemap =>
    langs.map((lang) => ({
      url: `${base}/${lang}${path}/`,
      changeFrequency,
      priority,
      alternates: { languages: { ar: `${base}/ar${path}/`, en: `${base}/en${path}/` } },
    }));
  const [cats, { items }, bundles] = await Promise.all([store.getCategories(), store.listProducts({}), loadBundles(3600)]);
  return [
    ...entry("", 1, "daily"),
    ...entry("/collections/all", 0.9, "daily"),
    ...cats.flatMap((c) => entry(`/collections/${c.slug}`, 0.8, "daily")),
    ...items.flatMap((p) => entry(`/products/${p.slug}`, 0.8, "daily")),
    ...entry("/bundles", 0.7, "daily"),
    ...bundles.flatMap((b) => entry(`/bundles/${b.id}`, 0.7, "daily")),
    ...["about", "faq", "shipping", "returns", "terms", "privacy", "contact", "reviews"].flatMap((s) => entry(`/${s}`, 0.4, "monthly")),
  ];
}
