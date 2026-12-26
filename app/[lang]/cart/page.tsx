import { NOINDEX } from "@/lib/seo";
export const metadata = NOINDEX;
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
