import type { Product } from "./types";

// صفحة «كل المنتجات» بتعرض كل منتج لوحده: المنتج اللي في مجموعة بيتحوّل لكارت
// لكل نوع، عشان مجموعة فيها ٨ أنواع تبقى ٨ كروت بدل كارت واحد.
// باقي الصفحات (الرئيسية، الأقسام، صفحة المنتج) بتفضل على التجميع زي ما هو.
export function variantCards(products: Product[]): Product[] {
  const out: Product[] = [];
  for (const p of products) {
    if (!p.variants || p.variants.length <= 1) { out.push(p); continue; }
    for (const v of p.variants) {
      const card: Product = {
        ...p,
        id: `${p.id}:${v.id}`,
        price: v.price,
        // مشطوب الكارت من النوع نفسه لو عليه عرض، وإلا مشطوب المنتج بس
        // لما النوع ده هو الأرخص المعروض — نفس قاعدة صفحة المنتج وكارت
        // الكتالوج، عشان البحث المفلتر ما يوريش سعر غير اللي جوه.
        compareAt: v.compareAt ?? (p.compareAt && v.price === p.price ? p.compareAt : undefined),
        image: p.variantImages?.[v.id]?.[0] || p.image,
        variants: [v],
        cardVariant: v.id,
      };
      out.push(card);
    }
  }
  return out;
}
