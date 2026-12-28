import type { Metadata } from "next";
import { brand } from "./brand";
import type { Lang } from "./types";
import { shareImage } from "./images";

// Canonical origin for SEO/share links. NEXT_PUBLIC_SITE_URL wins when set in
// Vercel; Daily Dose falls back to its live domain. Other brands without a
// configured origin keep relative URLs (Next resolves them per deployment).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (brand.slug === "daily_dose" ? "https://www.dailydosegroup.com" : "")).replace(/\/$/, "");

export function pageAlternates(lang: Lang, path = ""): Metadata["alternates"] {
  const clean = path ? `/${path.replace(/^\/+|\/+$/g, "")}` : "";
  return {
    canonical: `/${lang}${clean}/`,
    languages: { ar: `/ar${clean}/`, en: `/en${clean}/`, "x-default": `/ar${clean}/` },
  };
}

export function shareMeta(lang: Lang, title: string, description: string, path = "", image?: string, type: "website" | "product" = "website", siteName?: string): Metadata {
  const clean = path ? `/${path.replace(/^\/+|\/+$/g, "")}` : "";
  const img = shareImage(image) || brand.logo?.lockup;
  return {
    title,
    description,
    alternates: pageAlternates(lang, path),
    openGraph: {
      // Next 14 بيرفض og:type=product في الميتاداتا، فصفحة المنتج/الباندل
      // بتحطها بنفسها كـ<meta> والميتاداتا هنا من غير type.
      ...(type === "website" ? { type } : {}),
      locale: lang === "ar" ? "ar_EG" : "en_US",
      alternateLocale: lang === "ar" ? ["en_US"] : ["ar_EG"],
      siteName: siteName || brand.name[lang],
      title,
      description,
      url: `/${lang}${clean}/`,
      // نوع الصورة بس: أبعادها الفعلية مش معروفة هنا (نسخة w1200 أقصى
      // عرضها 1200 وارتفاعها على نسبة الأصل)، فما بنعلنش رقم ممكن يطلع غلط.
      ...(img ? { images: [{ url: img, alt: title.replace(/\s*\|[^|]*$/, ""), ...(/\.webp(\?|$)/i.test(img) ? { type: "image/webp" } : /\.png(\?|$)/i.test(img) ? { type: "image/png" } : /\.jpe?g(\?|$)/i.test(img) ? { type: "image/jpeg" } : {}) }] } : {}),
    },
    twitter: { card: img ? "summary_large_image" : "summary", title, description, ...(img ? { images: [{ url: img, alt: title.replace(/\s*\|[^|]*$/, "") }] } : {}) },
  };
}

export const NOINDEX: Metadata = { robots: { index: false, follow: false } };

export function clip(text: string, max = 160): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  if (chars.length <= max) return clean;
  // قص عند حد كلمة مش في نصها (وصف جوجل/المشاركة كان بينتهي «الفيتامين…»).
  const cut = chars.slice(0, max - 1).join("");
  const atWord = cut.replace(/\s+\S*$/, "").trim();
  return `${atWord.length >= max * 0.6 ? atWord : cut.trim()}…`;
}

// BreadcrumbList مرآة لمسار التنقل المعروض حرفيًا (نفس العناصر والروابط
// المطلقة بشرطة أخيرة زي productUrl) — لا محتوى إضافي لجوجل.
export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}/${it.path.replace(/^\/+|\/+$/g, "")}/`,
    })),
  };
}
