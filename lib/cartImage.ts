import type { CartLine } from "@/components/CartProvider";
import type { Product } from "@/lib/types";

// صورة سطر السلة. المنتج العادي بصورته، والباكدج بصورته المرفوعة.
// الباكدج اللي مالهوش صورة مرفوعة (الكارت وصفحة الباكدج بيعرضوا تجميعة صور
// المنتجات) بنديله صورة أول منتج جواه — أحسن من أيقونة فاضية، ومن غير ما
// نغيّر أي بيانات. اسم أول منتج بيتقرا من نص الأنواع اللي في السطر.
export function cartLineImage(l: Pick<CartLine, "slug" | "image" | "bundleId" | "variant">, products: Product[]): string | undefined {
  if (l.image) return l.image;
  const bySlug = products.find((p) => p.slug === l.slug)?.image;
  if (bySlug) return bySlug;
  if (!l.bundleId) return undefined;
  const first = (l.variant || "").split("+")[0].split("×")[0].trim();
  if (!first) return undefined;
  const hit = products.find((p) => p.name.ar === first || p.name.en === first);
  return hit?.image ?? hit?.images?.[0];
}
