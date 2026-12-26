import { NOINDEX } from "@/lib/seo";
export const metadata = NOINDEX;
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
