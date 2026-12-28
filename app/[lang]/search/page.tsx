import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site";
import { t } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { pageAlternates } from "@/lib/seo";
import { brand } from "@/lib/brand";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
// اسم المتجر من إعدادات الأدمن زي باقي الصفحات، مش ثابت في الكود —
// لو الاسم اتغير من الأدمن التاب بيتبعه.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = params.lang === "en" ? "en" : "ar";
  const site = await getSiteContent();
  return {
    title: `${lang === "ar" ? "البحث" : "Search"} | ${t(site.storeName, lang)}`,
    openGraph: { title: `${lang === "ar" ? "البحث" : "Search"} | ${t(site.storeName, lang)}`, images: brand.logo?.lockup ? [{ url: brand.logo.lockup }] : undefined },
    twitter: { card: "summary_large_image", title: `${lang === "ar" ? "البحث" : "Search"} | ${t(site.storeName, lang)}`, images: brand.logo?.lockup ? [brand.logo.lockup] : undefined },
    alternates: pageAlternates(lang, "search"),
    robots: { index: false, follow: false },
  };
}
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SearchPage from "@/components/SearchPage";
import ListingSkeleton from "@/components/ListingSkeleton";
import { isLang } from "@/lib/i18n";

export default function Search({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <Suspense fallback={<div className="container-x py-8"><h1 className="mb-6 text-3xl font-black">{params.lang === "ar" ? "البحث" : "Search"}</h1><ListingSkeleton lang={params.lang} /></div>}><SearchPage lang={params.lang} /></Suspense>;
}
