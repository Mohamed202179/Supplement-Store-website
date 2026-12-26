// معاينة صفحة من صفحات الموقع (من نحن / الأسئلة الشائعة / تواصل معنا …) بنفس
// مكوّن الصفحة الحقيقي، فالشكل واحد بالحرف. المسودة بتيجي من كوكي المعاينة،
// والكوكي متسابة على مسار /preview بس، فمستحيل توصل للصفحة الحقيقية.
import { notFound } from "next/navigation";
import About from "@/app/[lang]/about/page";
import Faq from "@/app/[lang]/faq/page";
import Contact from "@/app/[lang]/contact/page";
import Returns from "@/app/[lang]/returns/page";
import Terms from "@/app/[lang]/terms/page";
import Shipping from "@/app/[lang]/shipping/page";
import Privacy from "@/app/[lang]/privacy/page";
import Checkout from "@/app/[lang]/checkout/page";

export const dynamic = "force-dynamic";

type PageProps = { params: { lang: string } };
const PAGES: Record<string, (p: PageProps) => React.ReactNode> = {
  about: About,
  faq: Faq,
  contact: Contact,
  returns: Returns,
  terms: Terms,
  shipping: Shipping,
  privacy: Privacy,
  checkout: Checkout,
};

export default function PreviewPage({ params }: { params: { lang: string; slug: string[] } }) {
  const slug = (params.slug ?? [])[0] ?? "";
  const Page = PAGES[slug];
  if (!Page) notFound();
  // JSX مش نداء دالة: صفحات العميل (زي صفحة الدفع) لازم تترندر كمكوّن.
  return <Page params={{ lang: params.lang }} />;
}
