import { notFound } from "next/navigation";
import SitePage, { sitePageMetadata } from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

// نص الصفحة بقى من لوحة التحكم (نفس نصوص صفحة «الشحن والاسترجاع»).
export default function Shipping({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="shipping" />;
}

export async function generateMetadata({ params }: { params: { lang: string } }) {
  return sitePageMetadata(isLang(params.lang) ? params.lang : "ar", "shipping");
}
