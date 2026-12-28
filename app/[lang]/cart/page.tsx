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
  const title = `${lang === "ar" ? "سلة التسوق" : "Cart"} | ${t(site.storeName, lang)}`;
  return { ...shareMeta(lang, title, lang === "ar" ? "سلة التسوق في ديلي دوز" : "Your Daily Dose shopping cart", "cart", brand.logo?.lockup, "website", t(site.storeName, lang)), ...NOINDEX };
}
// السلة بتترندر لكل زيارة عشان أرقام الشحن والإجمالي تيجي من إعدادات المالك
// الحالية، مش من نسخة ثابتة وقت النشر. الشاشة في components/CartClient.tsx.
import { cookies } from "next/headers";
import CartClient from "@/components/CartClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function CartPage() {
  cookies();
  return <CartClient />;
}
