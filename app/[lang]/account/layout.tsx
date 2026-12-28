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
    title: `${lang === "ar" ? "حسابي" : "My account"} | ${t(site.storeName, lang)}`,
    openGraph: { title: `${lang === "ar" ? "حسابي" : "My account"} | ${t(site.storeName, lang)}`, images: brand.logo?.lockup ? [{ url: brand.logo.lockup }] : undefined },
    twitter: { card: "summary_large_image", title: `${lang === "ar" ? "حسابي" : "My account"} | ${t(site.storeName, lang)}`, images: brand.logo?.lockup ? [brand.logo.lockup] : undefined },
    alternates: pageAlternates(lang, "account"),
    robots: { index: false, follow: false },
  };
}
export default function AccountLayout({ children }: { children: React.ReactNode }) { return children; }
