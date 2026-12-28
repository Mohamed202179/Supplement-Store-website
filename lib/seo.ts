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

export function shareMeta(lang: Lang, title: string, description: string, path = "", image?: string, type: "website" | "product" = "website"): Metadata {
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
      siteName: brand.name[lang],
      title,
      description,
      url: `/${lang}${clean}/`,
      ...(img ? { images: [{ url: img, alt: title }] } : {}),
    },
    twitter: { card: img ? "summary_large_image" : "summary", title, description, ...(img ? { images: [img] } : {}) },
  };
}

export const NOINDEX: Metadata = { robots: { index: false, follow: false } };

export function clip(text: string, max = 160): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  return chars.length <= max ? clean : `${chars.slice(0, max - 1).join("").trim()}…`;
}
