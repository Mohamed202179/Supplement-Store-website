import type { Metadata } from "next";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const ar = params.lang !== "en";
  return {
    title: ar ? "إتمام الطلب | ديلي دوز" : "Checkout | Daily Dose",
    robots: { index: false, follow: false },
  };
}
// صفحة الدفع بتترندر لكل زيارة (مش نسخة ثابتة وقت البناء): طرق الدفع وأرقام
// التحويل لازم تيجي من إعدادات المالك وقت الزيارة. قراءة الكوكيز هنا بتجبر
// الرندر يكون ديناميكي، وبعدها الشاشة نفسها في components/CheckoutClient.tsx.
import { cookies } from "next/headers";
import CheckoutClient from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function CheckoutPage() {
  cookies(); // بيمنع أي تثبيت ثابت للصفحة وقت البناء
  return <CheckoutClient />;
}
