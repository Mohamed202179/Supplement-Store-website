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

// عرض الحجم/الجرعة بلغة الصفحة (فحص 2026-12-28: «الحجم: 60 servings»
// و«90 caps» و«3gm» في العربي): الوحدات المعروفة بتتعرب والأرقام بتبقى
// عربية مشرقية زي باقي الواجهة، واللي مش معروف بيعدي مطبّعًا زي ما هو.
// عرض فقط — قيمة الـPOS/المحتوى ما بتتلمسش، والمقارنة والدمج فوق على
// الصيغة المطبّعة الإنجليزية زي ما هي.
const AR_UNITS: Record<string, string> = {
  g: "جم", kg: "كجم", mg: "مجم", ml: "مل", l: "لتر",
  servings: "حصة", serving: "حصة", caps: "كبسولة", cap: "كبسولة",
  capsules: "كبسولة", capsule: "كبسولة", tabs: "قرص", tab: "قرص",
  tablets: "قرص", tablet: "قرص", drops: "قطرة", drop: "قطرة",
  sachets: "كيس", sachet: "كيس", sticks: "ستيك", stick: "ستيك",
  scoops: "سكوب", scoop: "سكوب",
};
const arNum = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]).replace(/\./g, "٫");
const EN_UNITS: Record<string, string> = {
  "جم": "g", "كجم": "kg", "مجم": "mg", "مل": "ml", "لتر": "l",
  "حصة": "servings", "حصص": "servings", "كبسولة": "caps", "قرص": "tabs",
  "نقطة": "drops", "قطرة": "drops", "كيس": "sachets",
};
export function localizeSizeLabel(size: string, lang: Lang): string {
  const s = normalizeSizeLabel(size ?? "");
  if (!s) return s;
  if (lang !== "ar") {
    // حجم محفوظ بالعربي («300 جم») بيطلع بوحدة إنجليزية في الإنجليزي.
    return s.replace(/([\d.,]+)\s*(جم|كجم|مجم|مل|لتر|حصة|حصص|كبسولة|قرص|نقطة|قطرة|كيس)/g,
      (all, n: string, u: string) => `${n} ${EN_UNITS[u] ?? u}`);
  }
  const m = s.match(/^([\d.,]+)\s+([A-Za-z]+)$/);
  if (m) return `${arNum(m[1])} ${AR_UNITS[m[2].toLowerCase()] ?? m[2]}`;
  // صيغة مركبة («30 g / 60 servings»): كل رقم+وحدة معروفة بتتعرب في مكانها،
  // وكلمات جرعة مركبة (heaped scoops/softgel/shot/½ scoop) قبل الوحدات المفردة.
  const compound = s
    .replace(/½\s*scoops?\b/gi, "نص سكوب")
    .replace(/([\d.,]+)\s*heaped scoops?\b/gi, "$1 سكوب ممتلئ")
    .replace(/\bheaped scoops?\b/gi, "سكوب ممتلئ")
    .replace(/([\d.,]+)\s*softgels?\b/gi, "$1 كبسولة جيلاتينية")
    .replace(/\bsoftgels\b/gi, "كبسولات جيلاتينية")
    .replace(/\bsoftgel\b/gi, "كبسولة جيلاتينية")
    .replace(/([\d.,]+)\s*shots?\b/gi, "$1 شوت")
    .replace(/\bin natural flavour\b/gi, "بطعم طبيعي")
    .replace(/\bin natural flavor\b/gi, "بطعم طبيعي");
  return arNum(compound.replace(/([\d.,]+)\s*(servings?|capsules?|caps?|tablets?|tabs?|drops?|sachets?|sticks?|scoops?|kg|mg|ml|g|l)\b/gi,
    (all, n: string, u: string) => `${n} ${AR_UNITS[u.toLowerCase()] ?? u}`));
}

// نكهة بلغة الصفحة: النكهة محفوظة بنص واحد للغتين، فالمعروفة بتترجم
// عرضًا (بطيخ في الإنجليزي وUnflavored في العربي كانوا بيظهروا زي ما
// هما)، والمجهولة بتعدي زي ما هي — مفيش ترجمة مخترعة لاسم مش معروف.
const FLAVORS: [string, string][] = [
  ["Unflavored", "بدون نكهة"], ["Unflavoured", "بدون نكهة"],
  ["Watermelon", "بطيخ"], ["Strawberry", "فراولة"], ["Chocolate", "شوكولاتة"],
  ["Vanilla", "فانيليا"], ["Cookies and cream", "كوكيز وكريمة"],
  ["Cookies & cream", "كوكيز وكريمة"], ["Orange", "برتقال"], ["Lemon", "ليمون"],
  ["Mango", "مانجو"], ["Banana", "موز"], ["Coffee", "قهوة"], ["Caramel", "كراميل"],
  ["Mint", "نعناع"], ["Grape", "عنب"], ["Apple", "تفاح"], ["Pineapple", "أناناس"],
  ["Peach", "خوخ"], ["Cola", "كولا"], ["Blueberry", "توت أزرق"], ["Berry", "توت"],
  ["Strawberry ice cream", "فراولة آيس كريم"], ["Vanilla ice cream", "فانيليا آيس كريم"],
  ["Chocolate ice cream", "شوكولاتة آيس كريم"], ["Gourmet chocolate", "شوكولاتة جورميه"],
  ["French vanilla", "فانيليا فرنسية"], ["Double chocolate", "شوكولاتة مضاعفة"],
  ["Fruit punch", "فواكه"], ["Green apple", "تفاح أخضر"], ["Blue raspberry", "توت أزرق"],
  ["Raspberry", "توت العليق"], ["Cherry", "كرز"], ["Lime", "ليمون أخضر"],
  ["Coconut", "جوز الهند"], ["Hazelnut", "بندق"], ["Peanut butter", "زبدة فول سوداني"],
  ["Salted caramel", "كراميل مملح"], ["Cinnamon", "قرفة"], ["Honey", "عسل"],
];
export function localizeFlavor(flavor: string, lang: Lang): string {
  const s = (flavor ?? "").trim();
  if (!s) return s;
  const hit = FLAVORS.find(([en, ar]) => en.toLowerCase() === s.toLowerCase() || ar === s);
  if (!hit) return s;
  return lang === "ar" ? hit[1] : hit[0];
}

// الماركة مكررة فوق الاسم: اسم POS بيبدأ بالماركة غالبًا، فالسطر الصغير
// فوق العنوان/الكارت بيكررها حرفيًا. بنخفي السطر بس لما الاسم يبدأ بها
// فعلًا (مقارنة بلا حساسية لحالة الحروف والترقيم) — الاسم نفسه ما بيتقصش.
export function nameStartsWithBrand(name: string, brand: string): boolean {
  const clean = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const n = clean(name ?? ""), b = clean(brand ?? "");
  return !!b && (n === b || n.startsWith(`${b} `));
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
  if (v.flavor) parts.push(localizeFlavor(v.flavor[lang], lang));
  else if ((p.variants?.length ?? 0) > 1) parts.push(neutralLabel(lang));
  if (v.size?.trim()) parts.push(localizeSizeLabel(v.size, lang));
  return parts.join(" · ");
}

// صورة النوع المختار: صور النوع لو موجودة، وبعدها صورة المنتج.
export function variantImage(p: Product, v: Variant | null): string {
  return (v ? p.variantImages?.[v.id]?.[0] : "") || p.image || "";
}
