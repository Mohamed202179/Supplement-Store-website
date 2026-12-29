// طبقة عرض للموقع بس — بنود التنظيف الـ11 المعتمدة من محمد (2026-12-26).
// شرطه الصريح: أي إضافة على الموقع بس، ومفيش حاجة تظهر أو تتعدل في الـPOS.
// عشان كده التصحيحات دي بتتطبق هنا وقت قراءة الكتالوج للعرض، وبيانات
// الـPOS (الاسم والماركة والمقاس والسعر والمخزون) ما بتتلمسش ولا بتتكتب.
// شاشة أدمن الموقع بتقرأ من RPC منفصل، فمش بتتأثر ولا بترجع تكتب القيم دي.
// المفتاح هو نفس مفتاح المنتج على الموقع: group_id لو المنتج جوه مجموعة،
// وإلا variant_id. حذف أي سطر هنا بيرجّع العرض لقيمة الـPOS زي ما هي.

// توحيد صيغة ماركة موجودة أصلًا (بند 3 و4): اختلاف حالة حروف بس،
// فبيتطبق على أي منتج ماركته مكتوبة بالصيغة التانية عشان الفلتر ما ينقسمش.
const BRAND_CANONICAL: Record<string, string> = {
  "yava labs": "Yava Labs",
  "pureganic": "Pureganic",
};

export function displayBrand(brand: string): string {
  return BRAND_CANONICAL[brand.trim().toLowerCase()] ?? brand;
}

type ProductOverride = {
  // اسم العرض على الموقع بدل اسم الـPOS.
  name?: string;
  // ماركة العرض لو فارغة أو مختلفة في الـPOS.
  brand?: string;
  // مقاس العرض: بيتحط لو المقاس فاضي في الـPOS، أو بيبدّل قيمة محددة
  // (replace) بس — أي مقاس تاني ييجي من الـPOS بعد كده بيعدي زي ما هو.
  size?: string;
  sizeReplaces?: string;
  // خريطة مقاسات عرض لمنتج بأنواع متعددة: المفتاح المقاس الخام من
  // الـPOS من غير مسافات وبحروف صغيرة، والقيمة مقاس العرض.
  sizeMap?: Record<string, string>;
};

const PRODUCT_OVERRIDES: Record<string, ProductOverride> = {
  // 1) Omega3 yava labs — الماركة فارغة في الـPOS.
  "8c7d0882-3945-4bc4-90ee-eaf9bca09275": { brand: "Yava Labs" },
  // 2) EZE DROPS SUGAR — بلا مقاس في الـPOS، الحجم الحقيقي 15 ml.
  "a531eb76-3a24-43f6-ba4e-d73596e04d5c": { size: "15 ml" },
  // 5) Omega3 Superior 14 (900 ج.م) — التمييز بالعدد.
  "0034f062-acff-49fc-9ffa-76177800ae6d": { name: "Omega-3 Superior 14 — 60 Caps" },
  // 6) Omega3 Superior 14 (1,500 ج.م) — التمييز بالعدد.
  "22e5be04-2074-4bca-87cf-1645f1fbaa04": { name: "Omega-3 Superior 14 — 120 Caps" },
  // 7) Zoomed lab omega3 — تصحيح إملاء الماركة في الاسم.
  "f804c2eb-bd24-4bb0-a590-306c8cdfb5f1": { name: "Zoomad Labs Omega-3" },
  // 8) Opti men — الصيغة الرسمية.
  "d19516a5-92fd-4dd5-98f4-f4729879432b": { name: "Opti-Men" },
  // 9) FARAH SECRETS Creatine — مقاس «300» بلا وحدة.
  "ece7a75d-64da-4153-97d1-b5dd1687185f": { size: "300 g", sizeReplaces: "300" },
  // Creatine Skeleton New — المقاسات الرسمية 300g/500g، والوحدة mg في
  // الـPOS غلط (فحص 2026-12-30). عرض الموقع بس، POS/سعر/مخزون زي ما هما.
  "4681eac7-ba90-4996-aee9-4a54815455ad": { sizeMap: { "300mg": "300 g", "500mg": "500 g" } },
  // Quamtrax — الاسم في الـPOS هو الماركة بس؛ وجه العبوة في صورة المتجر
  // PURE CREATINE 300G، فاسم العرض بيقول المنتج (فحص 2026-12-30).
  "199e30d7-d361-424d-8c39-123d22322cb0": { name: "Quamtrax Pure Creatine" },
  // بند 10 (Furiux mass: 3kg/3 kg) وبند 11 (صيغة الوحدة بالكتالوج)
  // متنفذين أصلًا في عرض الموقع بـ normalizeSizeLabel في lib/variantPick.ts
  // (اتنشروا في دفعة الكود bab68da): مسافة واحدة ووحدة صغيرة وgm→g وkilo→kg،
  // والمقاس الوهمي المكرر بيندمج في اختيار واحد من غير دمج أنواع أو مخزون.
};

export function productOverride(productId: string): ProductOverride | undefined {
  return PRODUCT_OVERRIDES[productId];
}

// مقاس العرض لنوع واحد: تصحيح المنتج لو ينطبق، وإلا قيمة الـPOS زي ما هي
// (تطبيع الصيغة نفسه بيحصل وقت العرض بـ normalizeSizeLabel).
export function displaySize(productId: string, rawSize: string): string {
  const o = PRODUCT_OVERRIDES[productId];
  if (o?.sizeMap) {
    const mapped = o.sizeMap[rawSize.trim().toLowerCase().replace(/\s+/g, "")];
    if (mapped) return mapped;
  }
  if (!o?.size) return rawSize;
  const raw = rawSize.trim();
  if (!raw) return o.size;
  if (o.sizeReplaces && raw === o.sizeReplaces) return o.size;
  return rawSize;
}

// أسماء الأقسام بالعربي لعرض الموقع بس: اسم القسم في الـPOS إنجليزي وبيظهر
// زي ما هو في الإنجليزي، وفي العربي بيتبدل بالاسم العربي هنا. حذف أي سطر
// بيرجّع الاسم الإنجليزي في العربي زي ما كان. الـPOS ما بيتلمسش.
const CATEGORY_AR: Record<string, string> = {
  "accessories": "إكسسوارات",
  "amino acids": "أحماض أمينية",
  "beta-alanine": "بيتا ألانين",
  "carbohydrates": "كربوهيدرات",
  "creatine": "كرياتين",
  "fat burner": "حارق دهون",
  "protein": "بروتين",
  "whey protein": "واي بروتين",
  "mass gainer": "ماس جينر",
  "pre-workout": "قبل التمرين",
  "pre workout": "قبل التمرين",
  "vitamins": "فيتامينات",
  "vitamins & minerals": "فيتامينات ومعادن",
  "omega 3": "أوميجا ٣",
  "omega-3": "أوميجا ٣",
  "glutamine": "جلوتامين",
  "bcaa": "BCAA",
  "eaa": "EAA",
  "energy": "طاقة",
  "recovery": "استشفاء",
  "weight loss": "خسارة وزن",
  "muscle gain": "زيادة عضل",
  "snacks": "سناكس",
  "protein bars": "بار بروتين",
  "collagen": "كولاجين",
  "testosterone": "تستوستيرون",
  "joint support": "دعم المفاصل",
  "sleep": "نوم",
  "bundles": "باكدجات",
  "bundles offers": "عروض الباكدجات",
  "offers": "عروض",
  "new arrivals": "وصل حديثًا",
  "best sellers": "الأكثر مبيعًا",
  // أقسام المتجر الفعلية اللي كانت لسه بتظهر بالإنجليزي في العربي
  // (بلاطات الرئيسية وفتات التنقل وصفحة القسم) — دفعة آمنة رابعة 2026-12-27.
  "iso protein": "بروتين آيزو",
  "l-arginine": "إل-أرجينين",
  "l-carnitine": "إل-كارنيتين",
  "l-citrulline": "إل-سيترولين",
  "l-glutamine": "إل-جلوتامين",
  "mass gainers": "ماس جينر",
  "multivitamins": "مالتي فيتامين",
  "omega3": "أوميجا ٣",
};

export function categoryNameAr(name: string): string {
  return CATEGORY_AR[name.trim().toLowerCase()] ?? name;
}
