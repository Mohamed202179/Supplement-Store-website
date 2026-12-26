import { NOINDEX } from "@/lib/seo";
export const metadata = NOINDEX;
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SearchPage from "@/components/SearchPage";
import { isLang } from "@/lib/i18n";

export default function Search({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <Suspense fallback={<div className="container-x min-h-[50vh] py-8" />}><SearchPage lang={params.lang} /></Suspense>;
}
