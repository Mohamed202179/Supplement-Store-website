import { notFound } from "next/navigation";

// صفحة الباندل التجريبية اتقفلت (فحص 2026-12-30): كانت عامة بخصومات
// وأسعار تجريبية مختلفة عن الحقيقي. أي وصول لها دلوقتي 404.
export const metadata = { robots: { index: false, follow: false } };

export default function BundlePreviewPage() {
  notFound();
}
