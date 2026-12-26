import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

// كل سؤال سطر بيبدأ بـ ## والإجابة اللي بعده، والمفتاح في لوحة التحكم.
export default function Faq({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="faq" accordion />;
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "faq");
}
