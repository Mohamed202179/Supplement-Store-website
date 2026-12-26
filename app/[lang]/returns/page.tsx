import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

export default function Returns({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="returns" />;
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "returns");
}
