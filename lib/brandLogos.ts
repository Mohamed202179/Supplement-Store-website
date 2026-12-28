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
};

// بيرجع الملف المتوازن لو اللوجو من العشرين (بالاسم المربوط أو بمساره
// الافتراضي)، وnull لو صورة أدمن تانية تتعرض زي ما هي.
export function balancedBrandLogo(src: string, brand?: string): string | null {
  if (DEFAULT_BRAND_LOGOS.includes(src)) return src.replace(/\.png$/, ".svg");
  const key = (brand ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return BALANCED_BY_BRAND[key] ?? null;
}
