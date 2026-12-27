import { notFound } from "next/navigation";
import type { Metadata } from "next";

// عنوان تبويب مخصص لصفحة 404 بدل عنوان الرئيسية العام، وnoindex عشان
// روابط غلط ما تتفهرسش.
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const ar = params.lang !== "en";
  return {
    title: ar ? "٤٠٤ — الصفحة غير موجودة | ديلي دوز" : "404 — Page not found | Daily Dose",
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
