import type { Lang, Product } from "./types";
import { cardLabel } from "./variantPick";

// سطر النوع في السلة بيتحفظ مترجمًا لحظة الإضافة، فتبديل اللغة كان
// بيوري نكهة/حجم بلغة الإضافة. بنعيد ترجمته وقت العرض من الكتالوج
// بـvariantId، والمحفوظ يفضل بديلًا لو المنتج مش في الكتالوج الحالي.
export function cartVariantLabel(
  line: { variantId: string; slug: string; variant: string; bundleId?: string },
  products: Product[],
  lang: Lang,
): string {
  if (line.bundleId) return line.variant;
  const p = products.find((x) => x.slug === line.slug);
  const v = p?.variants.find((x) => x.id === line.variantId);
  if (!p || !v) return line.variant;
  return cardLabel(p, v, lang) || line.variant;
}
