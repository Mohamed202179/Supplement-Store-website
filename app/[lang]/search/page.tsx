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
import { isLang } from "@/lib/i18n";

export default function Search({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <Suspense fallback={<div className="container-x min-h-[50vh] py-8" />}><SearchPage lang={params.lang} /></Suspense>;
}
