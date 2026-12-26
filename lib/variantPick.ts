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

// تطبيع عرض المقاس بس — بيانات الـPOS ما بتتلمسش: مسافة واحدة بين الرقم
// والوحدة، وتوحيد صيغ الوحدة المعروفة (gm→g وkilo→kg و500gm→500 g).
// اللي مش معروف بيعدي زي ما هو بعد تنضيف المسافات: 300 mg بتفضل mg
// ومقاس «300» بلا وحدة بيفضل زي ما هو — تحويلهم قرار بيانات لمحمد،
// مش تخمين في الواجهة.
const SIZE_UNITS: Record<string, string> = {
  gm: "g", gms: "g", gram: "g", grams: "g",
  kilo: "kg", kilos: "kg", kgs: "kg",
  lbs: "lb", mls: "ml", serving: "servings",
};
export function normalizeSizeLabel(size: string): string {
  const s = size.trim().replace(/\s+/g, " ");
  const m = s.match(/^([\d.,]+)\s*([A-Za-z]+)$/);
  if (!m) return s;
  return `${m[1]} ${SIZE_UNITS[m[2].toLowerCase()] ?? m[2].toLowerCase()}`;
}

export interface SizeOption { key: string; label: string; raws: string[] }

// مقاسات العرض: «3kg» و«3 kg» مقاس وهمي مكرر، بيندمجوا في اختيار واحد
// بس لو أسعارهم متطابقة؛ لو السعر مختلف بيظهروا زي ما هما عشان ما نخبيش
// سعر حقيقي، وتنضيفهم وقتها قرار بيانات. الاختيار نفسه بيروح لنوع حقيقي
// من الأنواع المدموجة، فالسعر والمخزون والسلة ما بيتغيروش.
export function sizeOptions(p: Product): SizeOption[] {
  const raws = Array.from(new Set(p.variants.map((v) => v.size).filter((s) => s.trim() !== "")));
  const pricesOf = (raw: string) => new Set(p.variants.filter((v) => v.size === raw).map((v) => v.price));
  const options: SizeOption[] = [];
  for (const raw of raws) {
    const label = normalizeSizeLabel(raw);
    const prices = pricesOf(raw);
    const twin = options.find((o) => o.label === label && o.raws.every((r) => {
      const rp = pricesOf(r);
      return rp.size === prices.size && Array.from(prices).every((x) => rp.has(x));
    }));
    if (twin) twin.raws.push(raw);
    else options.push({ key: raw, label, raws: [raw] });
  }
  return options;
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
  if (v.size?.trim()) parts.push(normalizeSizeLabel(v.size));
  return parts.join(" · ");
}

// صورة النوع المختار: صور النوع لو موجودة، وبعدها صورة المنتج.
export function variantImage(p: Product, v: Variant | null): string {
  return (v ? p.variantImages?.[v.id]?.[0] : "") || p.image || "";
}
