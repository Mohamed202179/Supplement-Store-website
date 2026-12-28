// الصفحة الرئيسية: العرض نفسه في components/HomeView.tsx — عشان المعاينة تقدر
// ترندر نفس الصفحة بمسودة الأدمن من غير أي كتابة في القاعدة.
import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { getSiteContent } from "@/lib/site";
import { isLang } from "@/lib/i18n";
import { t, arDisplayText } from "@/lib/format";
import { shareMeta } from "@/lib/seo";
import type { Lang } from "@/lib/types";

export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  return shareMeta(lang, `${t(site.storeName, lang)} | ${t(site.tagline, lang)}`, arDisplayText(t(site.heroText, lang), lang), "", undefined, "website", t(site.storeName, lang));
}

export default async function Home({ params }: { params: { lang: string } }) {
  return <HomeView lang={params.lang} />;
}
