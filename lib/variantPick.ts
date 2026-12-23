// اختيار النوع اللي الكارت بيتكلم عنه.
// القاعدة: الكارت وصفحة المنتج لازم يقروا نفس النوع — نفس الصورة ونفس الاسم
// ونفس السعر. بنختار أرخص نوع متاح في المخزون (ولو كله خلص، أرخص نوع)،
// وصفحة المنتج بتفتح عليه.
import type { Lang, Product, Variant } from "./types";

export function pickVariant(p: Product): Variant | null {
  const pool = p.variants ?? [];
  if (!pool.length) return null;
  const inStock = pool.filter((v) => v.stock > 0);
  const use = inStock.length ? inStock : pool;
  return use.reduce((a, v) => (v.price < a.price ? v : a), use[0]);
}

// مفتاح النكهة: النوع اللي نكهته فاضية ليه مفتاح فاضي، وده مش خطأ — بيتعرض
// بزرار باسم محايد بدل ما يختفي.
export const flavorKey = (v: Variant | null | undefined): string => v?.flavor?.en ?? "";

export const neutralLabel = (lang: Lang): string => (lang === "ar" ? "النوع الأساسي" : "Standard");

// سطر التفاصيل على الكارت: نكهة النوع المختار (أو الاسم المحايد لو ملهوش نكهة)
// وبعده المقاس. النوع الوحيد اللي ملهوش نكهة ولا مقاس ما بيضيفش سطر فاضي.
export function cardLabel(p: Product, v: Variant | null, lang: Lang): string {
  if (!v) return "";
  const parts: string[] = [];
  if (v.flavor) parts.push(v.flavor[lang]);
  else if ((p.variants?.length ?? 0) > 1) parts.push(neutralLabel(lang));
  if (v.size) parts.push(v.size);
  return parts.join(" · ");
}

// صورة النوع المختار: صور النوع لو موجودة، وبعدها صورة المنتج.
export function variantImage(p: Product, v: Variant | null): string {
  return (v ? p.variantImages?.[v.id]?.[0] : "") || p.image || "";
}
