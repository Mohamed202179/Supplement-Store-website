import { notFound } from "next/navigation";
import SitePage from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

// سياسة الخصوصية: نفس مكوّن صفحات الموقع، والنص من لوحة التحكم مع نص افتراضي هنا.
export default function Privacy({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="privacy" />;
}
