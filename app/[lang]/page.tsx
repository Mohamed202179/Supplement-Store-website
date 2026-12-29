// الصفحة الرئيسية: العرض نفسه في components/HomeView.tsx — عشان المعاينة تقدر
// ترندر نفس الصفحة بمسودة الأدمن من غير أي كتابة في القاعدة.
import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { getSiteContent } from "@/lib/site";
import { isLang } from "@/lib/i18n";
import { t, arDisplayText } from "@/lib/format";
import { shareMeta, SITE_URL, clip } from "@/lib/seo";
import { brand } from "@/lib/brand";
import type { Lang } from "@/lib/types";

export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  return shareMeta(lang, `${t(site.storeName, lang)} | ${t(site.tagline, lang)}`, clip(arDisplayText(t(site.heroText, lang), lang)), "", undefined, "website", t(site.storeName, lang));
}

export default async function Home({ params }: { params: { lang: string } }) {
  const lang: Lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  // بيانات منظمة من بيانات موجودة أصلًا على الموقع بس — صفر ادعاءات جديدة.
  const org: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    ...(SITE_URL ? { "@id": `${SITE_URL}/#organization` } : {}),
    name: t(site.storeName, lang),
    ...(SITE_URL ? { url: `${SITE_URL}/${lang}/` } : {}),
    ...(brand.logo?.lockup && SITE_URL ? { logo: `${SITE_URL}${brand.logo.lockup}` } : {}),
    ...(site.phone.trim() ? { telephone: site.phone.trim() } : {}),
    ...(site.email.trim() ? { email: site.email.trim() } : {}),
    ...(() => {
      const ig = site.instagram.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/$/, "");
      return ig && /^[A-Za-z0-9._]+$/.test(ig) ? { sameAs: [`https://instagram.com/${ig}`] } : {};
    })(),
  };
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    ...(SITE_URL ? { "@id": `${SITE_URL}/#website`, publisher: { "@id": `${SITE_URL}/#organization` } } : {}),
    name: t(site.storeName, lang),
    ...(SITE_URL ? { url: `${SITE_URL}/${lang}/` } : {}),
    inLanguage: lang === "ar" ? "ar-EG" : "en",
    // بحث الموقع نفسه (/search/?q=) معلن لجوجل — نفس صفحة البحث الحقيقية.
    ...(SITE_URL ? { potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/${lang}/search/?q={search_term_string}` }, "query-input": "required name=search_term_string" } } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <HomeView lang={params.lang} />
    </>
  );
}
