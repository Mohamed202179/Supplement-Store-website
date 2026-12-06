import { notFound } from "next/navigation";
import SitePage from "@/components/SitePage";
import { isLang } from "@/lib/i18n";

// كل سؤال سطر بيبدأ بـ ## والإجابة اللي بعده، والمفتاح في لوحة التحكم.
export default function Faq({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  return <SitePage lang={params.lang} slug="faq" accordion />;
}
