// العرض الشغال اللي شريحة «عرض الأسبوع» بتعرضه: المنتج + وقت نهاية العرض.
// المصدر جدول العروض نفسه (sql/35_web_deal.sql) — نفس الجدول اللي بيحدد سعر
// المنتج والسلة والطلب، فالبانر والسعر مستحيل يختلفوا.
// endsAt = وقت نهاية العرض. ممكن يكون null لعرض من غير تاريخ نهاية (شريحة من غير عدّاد).
export type LiveDeal = { productId: string; endsAt: string | null };

// النسبة من السعرين. بتتقرب لأقرب عدد صحيح، وبتترجع صفر لو الخصم مش حقيقي.
export function discountPercent(basePrice: number, salePrice: number): number {
  if (!(basePrice > 0) || !(salePrice > 0) || salePrice >= basePrice) return 0;
  return Math.round((1 - salePrice / basePrice) * 100);
}
