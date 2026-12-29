// شريط اللوجوهات في الرئيسية: صور بس، من غير أي أسماء ماركات.
// القايمة الافتراضية هي العشرين لوجو اللي المالك بعتهم (ملفات في public/brand-logos).
// أي تعديل من الأدمن بيتحفظ في إعدادات الموقع تحت نفس المفتاح كقايمة روابط بالترتيب،
// والقايمة المحفوظة بتغلب الافتراضية. مفيش مفتاح محفوظ = الافتراضية، وقايمة فاضية = مفيش شريط.
export const BRAND_LOGOS_KEY = "ui_brand_logos";

export const DEFAULT_BRAND_LOGOS: string[] = [
  "/brand-logos/now.png",
  "/brand-logos/nutriversum.png",
  "/brand-logos/red-rex.png",
  "/brand-logos/marvelous-nutrition.png",
  "/brand-logos/william-bonac-signature.png",
  "/brand-logos/applied-nutrition.png",
  "/brand-logos/yava-labs.png",
  "/brand-logos/evolve.png",
  "/brand-logos/superior-14.png",
  "/brand-logos/nutrabolics.png",
  "/brand-logos/dymatize.png",
  "/brand-logos/pureganic.png",
  "/brand-logos/nutrex-research.png",
  "/brand-logos/big-man.png",
  "/brand-logos/zoomad-labs.png",
  "/brand-logos/dy-nutrition.png",
  "/brand-logos/strong-muscles.png",
  "/brand-logos/allmax-nutrition.png",
  "/brand-logos/optimum-nutrition.png",
  "/brand-logos/farah-secrets.png",
  "/brand-logos/muscletech.svg",
];

// روابط مقبولة بس: http(s) أو مسار من جذر الموقع. أي حاجة تانية بتترمي.
const ok = (v: unknown) => typeof v === "string" && (/^https?:\/\/\S+$/i.test(v.trim()) || v.trim().startsWith("/"));

// الشكل الجديد: ["url", "url", ...] بالترتيب — ده اللي بيتحفظ من الأدمن.
// الشكل القديم (اسم ماركة → صورة) بقى مش مستخدم: المالك طلب يشيل كل اللي كان في
// الشريط ويبدأ بالعشرين لوجو الجديدة، فالقايمة الافتراضية هي اللي بتظهر لحد ما
// يحفظ أول تعديل من الأدمن. الصور القديمة نفسها ما اتلمستش في التخزين.
export function parseBrandLogos(raw?: string): string[] {
  if (raw === undefined || raw === null) return DEFAULT_BRAND_LOGOS;
  if (!raw.trim()) return []; // محفوظة فاضية = المالك شال الشريط قصدًا
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.filter(ok).map((s: string) => s.trim());
    return DEFAULT_BRAND_LOGOS;
  } catch {
    return DEFAULT_BRAND_LOGOS;
  }
}

// اللوجوهات المتوازنة (اعتمدها المالك): كل ملف ارتفاعه 480 والتوازن البصري جوه
// الملف نفسه (العريض حواليه حشو شفاف، والضيق بارتفاع كامل)، فالشريط بيعرض
// الكل بارتفاع موحد واحد بدل جدول ارتفاعات لكل لوجو، وبألوان كل ماركة الأصلية.
// الشريط الحي بييجي من قايمة محفوظة في الأدمن (روابط تخزين) بترتيب المالك وربط
// ضغطة كل لوجو بماركتها؛ طبقة العرض دي بتربط اسم الماركة بالملف المتوازن،
// فالترتيب والروابط يفضلوا زي ما هما، والصور المحفوظة نفسها ما بتتلمسش.
// أي ماركة مش في العشرين بتتعرض بصورتها المحفوظة زي ما هي.
// الملف المتوازن SVG جواه نفس الـPNG المعتمدة بالبكسل (ارتفاع 480، شفافة،
// ألوان أصلية) لأن أداة النشر بتقبل ملفات نصية بس؛ الشكل المعروض هو نفسه.
const BALANCED_BY_BRAND: Record<string, string> = {
  "now": "/brand-logos/now.svg",
  "nutriversum": "/brand-logos/nutriversum.svg",
  "red rex": "/brand-logos/red-rex.svg",
  "marvelous": "/brand-logos/marvelous-nutrition.svg",
  "marvelous nutrition": "/brand-logos/marvelous-nutrition.svg",
  "william bonac": "/brand-logos/william-bonac-signature.svg",
  "william bonac signature": "/brand-logos/william-bonac-signature.svg",
  "applied nutrition": "/brand-logos/applied-nutrition.svg",
  "yava": "/brand-logos/yava-labs.svg",
  "yava labs": "/brand-logos/yava-labs.svg",
  "evolve": "/brand-logos/evolve.svg",
  "superior 14": "/brand-logos/superior-14.svg",
  "nutrabolics": "/brand-logos/nutrabolics.svg",
  "dymatize": "/brand-logos/dymatize.svg",
  "pureganic": "/brand-logos/pureganic.svg",
  "nutrex": "/brand-logos/nutrex-research.svg",
  "nutrex research": "/brand-logos/nutrex-research.svg",
  "big man": "/brand-logos/big-man.svg",
  "zoomad labs": "/brand-logos/zoomad-labs.svg",
  "dy": "/brand-logos/dy-nutrition.svg",
  "dy nutrition": "/brand-logos/dy-nutrition.svg",
  "strong muscle": "/brand-logos/strong-muscles.svg",
  "strong muscles": "/brand-logos/strong-muscles.svg",
  "allmax": "/brand-logos/allmax-nutrition.svg",
  "allmax nutrition": "/brand-logos/allmax-nutrition.svg",
  "optimum nutrition": "/brand-logos/optimum-nutrition.svg",
  "on": "/brand-logos/optimum-nutrition.svg",
  "farah secrets": "/brand-logos/farah-secrets.svg",
  "muscletech": "/brand-logos/muscletech.svg",
  "muscle tech": "/brand-logos/muscletech.svg",
};

// بيرجع الملف المتوازن لو اللوجو من العشرين (بالاسم المربوط أو بمساره
// الافتراضي)، وnull لو صورة أدمن تانية تتعرض زي ما هي.
export function balancedBrandLogo(src: string, brand?: string): string | null {
  if (DEFAULT_BRAND_LOGOS.includes(src)) return src.replace(/\.png$/, ".svg");
  const key = (brand ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return BALANCED_BY_BRAND[key] ?? null;
}

// أبعاد الملفات المتوازنة نفسها (viewBox كل SVG: ارتفاع 480 وعرضه تحت):
// بتتمرر width/height للصورة فعرض التراك يبقى معروف قبل التحميل الكسول
// وما يقفزش مع وصول كل لوجو. لوجوهات أدمن غير المتوازنة بلا أبعاد زي ما هي.
const BALANCED_SIZE: Record<string, number> = {
  "/brand-logos/now.svg": 1022,
  "/brand-logos/nutriversum.svg": 1746,
  "/brand-logos/red-rex.svg": 305,
  "/brand-logos/marvelous-nutrition.svg": 614,
  "/brand-logos/william-bonac-signature.svg": 389,
  "/brand-logos/applied-nutrition.svg": 480,
  "/brand-logos/yava-labs.svg": 1260,
  "/brand-logos/evolve.svg": 1453,
  "/brand-logos/superior-14.svg": 430,
  "/brand-logos/nutrabolics.svg": 769,
  "/brand-logos/dymatize.svg": 325,
  "/brand-logos/pureganic.svg": 1011,
  "/brand-logos/nutrex-research.svg": 1057,
  "/brand-logos/big-man.svg": 1129,
  "/brand-logos/zoomad-labs.svg": 634,
  "/brand-logos/dy-nutrition.svg": 853,
  "/brand-logos/strong-muscles.svg": 932,
  "/brand-logos/allmax-nutrition.svg": 1421,
  "/brand-logos/optimum-nutrition.svg": 1382,
  "/brand-logos/farah-secrets.svg": 983,
  "/brand-logos/muscletech.svg": 868,
};

export function balancedBrandLogoSize(balanced: string | null): { width: number; height: number } | null {
  const w = balanced ? BALANCED_SIZE[balanced] : undefined;
  return w ? { width: w, height: 480 } : null;
}

// ماركات المالك طلب يضيفها للشريط بعد ما حفظ قايمته في الأدمن: بتتزود في
// آخر الشريط مربوطة باسم الماركة في الكتالوج، فالضغط عليها بيفتح منتجاتها
// زي الباقيين. القايمة المحفوظة نفسها ما بتتلمسش، ولو المالك ضاف الماركة
// من الأدمن بنفسه الإضافة دي بتقف لوحدها (مفيش تكرار). ماركة مالهاش
// منتجات في الكتالوج ما بتظهرش، وشريط محفوظ فاضي (المالك شاله) بيضل فاضي.
const EXTRA_BRAND_LOGOS: { brand: string; src: string }[] = [
  { brand: "MuscleTech", src: "/brand-logos/muscletech.svg" },
];

export function withExtraBrandLogos(
  logos: string[],
  brandMap: Record<string, string>,
  catalogBrands: string[],
): { logos: string[]; brands: Record<string, string> } {
  if (!logos.length) return { logos, brands: brandMap };
  let outLogos = logos;
  let outBrands = brandMap;
  for (const extra of EXTRA_BRAND_LOGOS) {
    const exact = catalogBrands.find((b) => b.trim().toLowerCase() === extra.brand.toLowerCase());
    if (!exact) continue; // مفيش منتجات للماركة = مفيش لوجو يودي لفلتر فاضي
    const bound = Object.entries(outBrands).some(
      ([src, b]) => outLogos.includes(src) && b.trim().toLowerCase() === extra.brand.toLowerCase(),
    );
    if (bound) continue; // المالك ربطها بنفسه من الأدمن خلاص
    if (!outLogos.includes(extra.src)) outLogos = [...outLogos, extra.src];
    outBrands = { ...outBrands, [extra.src]: exact };
  }
  return { logos: outLogos, brands: outBrands };
}
