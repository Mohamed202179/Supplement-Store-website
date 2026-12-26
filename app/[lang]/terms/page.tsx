import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

export default function Terms({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="terms" />;
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "terms");
}
