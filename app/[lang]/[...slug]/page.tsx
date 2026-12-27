import { notFound } from "next/navigation";

// أي رابط تحت /ar أو /en مش موجود بيقع هنا، فتظهر صفحة 404 بهوية الموقع
// (app/[lang]/not-found.tsx) بدل الافتراضية الإنجليزية بتاعة Next.
// الروابط بره اللغتين لسه افتراضية: مفيش root layout في المشروع، وعلاجها
// إعادة هيكلة روتات لوحدها مش دفعة إصلاحات آمنة.
export default function CatchAll() {
  notFound();
}
