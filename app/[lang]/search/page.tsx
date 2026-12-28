import type { Metadata } from "next";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const ar = params.lang !== "en";
  return {
    title: ar ? "البحث | ديلي دوز" : "Search | Daily Dose",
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
  return <Suspense fallback={<div className="container-x py-8"><ListingSkeleton lang={params.lang} /></div>}><SearchPage lang={params.lang} /></Suspense>;
}
