import type { Metadata } from "next";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const ar = params.lang !== "en";
  return {
    title: ar ? "سلة التسوق | ديلي دوز" : "Cart | Daily Dose",
    robots: { index: false, follow: false },
  };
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
