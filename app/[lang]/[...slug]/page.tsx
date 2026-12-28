import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site";
import { isLang } from "@/lib/i18n";
import { t } from "@/lib/format";

// عنوان تبويب مخصص لصفحة 404 باسم المتجر من الإعدادات (زي باقي الصفحات)،
// وnoindex عشان روابط غلط ما تتفهرسش.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang = isLang(params.lang) ? params.lang : "ar";
  const site = await getSiteContent();
  const name = t(site.storeName, lang);
  return {
    title: lang === "ar" ? `٤٠٤ — الصفحة غير موجودة | ${name}` : `404 — Page not found | ${name}`,
    robots: { index: false, follow: false },
  };
}

// أي رابط تحت /ar أو /en مش موجود بيقع هنا، فتظهر صفحة 404 بهوية الموقع
// (app/[lang]/not-found.tsx) بدل الافتراضية الإنجليزية بتاعة Next.
// الروابط بره اللغتين لسه افتراضية: مفيش root layout في المشروع، وعلاجها
// إعادة هيكلة روتات لوحدها مش دفعة إصلاحات آمنة.
export default function CatchAll() {
  notFound();
}
