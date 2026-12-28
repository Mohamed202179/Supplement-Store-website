import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site";
import { t } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { NOINDEX, shareMeta } from "@/lib/seo";
import { brand } from "@/lib/brand";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
// اسم المتجر من إعدادات الأدمن زي باقي الصفحات، مش ثابت في الكود —
// لو الاسم اتغير من الأدمن التاب بيتبعه.
export async function generateMetadata({ params, searchParams }: { params: { lang: string }; searchParams?: { q?: string } }): Promise<Metadata> {
  const lang: Lang = params.lang === "en" ? "en" : "ar";
  const site = await getSiteContent();
  const qRaw = String(searchParams?.q || "").trim().slice(0, 60);
  const q = qRaw.length > 40 ? `${qRaw.slice(0, 40)}…` : qRaw;
  const label = lang === "ar" ? "البحث" : "Search";
  const title = `${q ? `${label}: ${q}` : label} | ${t(site.storeName, lang)}`;
  return { ...shareMeta(lang, title, lang === "ar" ? "ابحث في منتجات ديلي دوز" : "Search Daily Dose products", "search", brand.logo?.lockup, "website", t(site.storeName, lang)), ...NOINDEX };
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
