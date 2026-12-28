import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site";
import { t } from "@/lib/format";
import type { Lang } from "@/lib/types";
import { NOINDEX, shareMeta } from "@/lib/seo";
import { brand } from "@/lib/brand";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
// اسم المتجر من إعدادات الأدمن زي باقي الصفحات، مش ثابت في الكود —
// لو الاسم اتغير من الأدمن التاب بيتبعه.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = params.lang === "en" ? "en" : "ar";
  const site = await getSiteContent();
  const title = `${lang === "ar" ? "حسابي" : "My account"} | ${t(site.storeName, lang)}`;
  return { ...shareMeta(lang, title, lang === "ar" ? "حسابك في ديلي دوز" : "Your Daily Dose account", "account", brand.logo?.lockup, "website", t(site.storeName, lang)), ...NOINDEX };
}
export default function AccountLayout({ children }: { children: React.ReactNode }) { return children; }
