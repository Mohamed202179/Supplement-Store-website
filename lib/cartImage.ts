import type { CartLine } from "@/components/CartProvider";
import type { BundlePart } from "@/lib/pricing";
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

// منتجات الباكدج من سطر السلة: نص الأنواع فيه "اسم × كمية + اسم × كمية".
// بنطابق الأسماء مع الكتالوج عشان نجيب صورهم ونرسم نفس كولاج كارت الباكدج
// (السلة محفوظة في المتصفح من غير بيانات الباكدج، فالمطابقة بالاسم).
export function bundleLineParts(
  l: Pick<CartLine, "bundleId" | "variant">,
  products: Product[],
): BundlePart[] | null {
  if (!l.bundleId) return null;
  const out: BundlePart[] = [];
  for (const seg of (l.variant || "").split("+")) {
    const [rawName, rawQty] = seg.split("×");
    const name = (rawName || "").trim();
    if (!name) continue;
    const qty = Number((rawQty || "1").trim()) || 1;
    const p = products.find((x) => x.name.ar === name || x.name.en === name);
    out.push({ product_id: p?.id ?? name, name, qty, image_url: p?.image ?? p?.images?.[0] ?? null, price: 0 });
  }
  return out.length ? out : null;
}

// هل نرسم الكولاج؟ لما السطر باكدج ومفيش صورة مرفوعة للباكدج. لو السطر شايل صورة
// هي نفس صورة أحد المنتجات (اللي كانت بتتحط قبل كده كبديل) بنعتبرها مفيش صورة
// ونرسم الكولاج، عشان السلات المحفوظة قبل التحديث تبقى صح.
export function useBundleCollage(
  l: Pick<CartLine, "bundleId" | "variant" | "image">,
  products: Product[],
): BundlePart[] | null {
  const parts = bundleLineParts(l, products);
  if (!parts) return null;
  const own = l.image;
  if (!own) return parts;
  const isProductShot = products.some((p) => p.image === own || p.images?.[0] === own);
  return isProductShot ? parts : null;
}
