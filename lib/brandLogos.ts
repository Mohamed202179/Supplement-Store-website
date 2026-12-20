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
];

// روابط مقبولة بس: http(s) أو مسار من جذر الموقع. أي حاجة تانية بتترمي.
const ok = (v: unknown) => typeof v === "string" && (/^https?:\/\/\S+$/i.test(v.trim()) || v.trim().startsWith("/"));

// الشكل الجديد: ["url", "url", ...] بالترتيب — ده اللي بيتحفظ من الأدمن.
// الشكل القديم (اسم ماركة → صورة) بقى مش مستخدم: المالك طلب يشيل كل اللي كان في
// الشريط ويبدأ بالعشرين لوجو الجديدة، فالقايمة الافتراضية هي اللي بتظهر لحد ما
// يحفظ أول تعديل من الأدمن. الصور القديمة نفسها ما اتلمستش في التخزين.
export function parseBrandLogos(raw?: string): string[] {
  if (raw === undefined || raw === null) return DEFAULT_BRAND_LOGOS;
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.filter(ok).map((s: string) => s.trim());
    return DEFAULT_BRAND_LOGOS;
  } catch {
    return DEFAULT_BRAND_LOGOS;
  }
}
