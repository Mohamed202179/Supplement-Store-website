// نسخ الصورة: الأصل بيفضل زي ما هو في مكانه، وجنبه نسخ WebP بنفس الاسم:
//   <الاسم>-w1200.webp  لصفحة المنتج (وأي مكان كبير)
//   <الاسم>-w600.webp   للكارت في القوايم
//   <الاسم>-w400.webp   للكارت على الموبايل والصور الصغيرة
// النسخ بتتولد عند الرفع من الأدمن (lib/admin.ts) وبالـbackfill التلقائي
// (scripts/reencode-images.mjs)، فالتغطية ماشية على الصور القديمة والجديدة.
// اللينك اللي بيتسجل في القاعدة هو الأصل، فالنسخ بتتشتق من الاسم في أي وقت،
// ولو نسخة مش موجودة الصورة بترجع للأصل (ProductImage بيتعامل مع ده).
// نفس النظام بيشتغل على صور الـPOS وصور الشاشة، لأن الاتنين على نفس التخزين.

export type ImgSize = "hero" | "card";

const WIDTH: Record<ImgSize, number> = { hero: 1200, card: 600 };

// الكارت بيتعرض على الموبايل في عمودين (حوالي 171 بكسل) وعلى الديسكتوب لحد 280،
// فنسخة 600 كانت أكبر من اللازم بـ1.75 مرة. بنبعت 400 للموبايل و600 للشاشات
// الكبيرة عن طريق srcset، ونفس سلسلة الرجوع للأصل لو النسخة مش موجودة.
export const CARD_WIDTHS = [400, 600] as const;

// رقم نسخة الكاش: لما نسخة موجودة بتتستبدل بنفس الاسم، الرقم ده بيتغير عشان
// المتصفح والـCDN يجيبوا الجديدة فورًا بدل ما يفضلوا على القديمة ساعة.
const VERSION = "2";
// رقم نسخة الـWebP: ملفات جديدة تماماً، فمش محتاجة تدوير كاش زي الـJPEG.
const WEBP_VERSION = "1";

// أي لينك على تخزين Supabase العام. اللينكات الخارجية بتفضل زي ما هي.
const STORAGE = "/storage/v1/object/public/";
// srcset بيتفصل بمسافات وفواصل: اسم ملف فيه أي منهما بيكسر المرشح كله.
const srcsetUrl = (u: string) => u.replace(/ /g, "%20").replace(/,/g, "%2C");

export type VariantFormat = "webp" | "jpg";

// النسخ اللي بنجربها بالترتيب: نسخة JPEG المصرّفة، وبعدين الأصل. الكارت بياخد
// 600 في كل الحالات، وصفحة المنتج 1200، فالنسخة الصغيرة عمرها ما بتستخدم مكان
// الكبيرة. مفيش نسخة WebP على التخزين لأي صورة اختبرناها (7 صور)، فطلبها كان
// بيضيّع دورة كاملة فاشلة على كل صورة في الموقع قبل ما نوصل للـJPEG.
// صور كروت الأقسام المحلية كانت PNG تقيلة (لحد 735KB للكارت الصغير)؛
// النسخة المعروضة WebP شفافة بنفس الشكل والألوان جوه غلاف SVG نصي،
// والمسار المحفوظ في الأدمن ما بيتلمسش — التحويل طبقة عرض بس.
export function localCardWebp(url: string): string | null {
  // new-arrivals.webp بترجع 404 على الحي (ملف ثنائي ما بيترفعش)، لكن
  // نسخة SVG النصية موجودة حيًا وأخف بكتير من PNG الـ752KB.
  if ((url || "").toLowerCase() === "/dd-cards/new-arrivals.png") return "/dd-cards/new-arrivals.svg";
  const m = /^\/dd-cards\/([a-z0-9-]+)\.png$/i.exec(url || "");
  // ملف WebP مباشرة (موجود جنب الـPNG): أخف من SVG ملفوف base64.
  return m ? `/dd-cards/${m[1]}.webp` : null;
}

export function variantCandidates(url: string, size: ImgSize): string[] {
  const local = localCardWebp(url);
  if (local) return [local, url];
  if (!url || !url.includes(STORAGE)) return [url];
  if (/-w(600|1200)\.(webp|jpg)(\?|$)/i.test(url)) return [url]; // النسخة نفسها
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  if (!m) return [url];
  // الأصل WebP كمان ليه نسخ w600/w1200 بنفس التسمية: الموبايل ما ينزّلش
  // الأصل الكامل (١٣٠–١٩٥KB) ونسخة أصغر موجودة. الرجوع للأصل في السلسلة
  // بيغطي نسخة ناقصة.
  if (size === "hero" && /\.webp$/i.test(url)) {
    return [`${m[1]}-w1200.webp?v=${WEBP_VERSION}`, `${m[1]}-w600.webp?v=${WEBP_VERSION}`, url];
  }
  if (size === "hero") {
    // الـWebP الأول لأنه بيحفظ الشفافية، والـJPEG احتياطي.
    // 1200 WebP لو موجودة، وبعدها 600 WebP (شفافة دايماً وموجودة لكل صورة)،
    // وبعدها 1200 JPEG، وأخيراً الأصل. الـ600 قبل الـJPEG عشان الأسود ما يظهرش.
    return [`${m[1]}-w1200.webp?v=${WEBP_VERSION}`, `${m[1]}-w600.webp?v=${WEBP_VERSION}`, `${m[1]}-w1200.jpg?v=${VERSION}`, url];
  }
  const base = `${m[1]}-w${WIDTH[size]}`;
  return [`${base}.jpg?v=${VERSION}`, url];
}

// سلسلة الكارت: WebP (بيحفظ الشفافية) 400 و600، وبعدين JPEG لو النسخة مش موجودة،
// وبعدين الأصل. الـJPEG بيلزق الشفافية على أسود، فالـWebP هو اللي بيتعرض الأول.
export function cardCandidates(url: string): string[] {
  const local = localCardWebp(url);
  if (local) return [local, url];
  if (!url || !url.includes(STORAGE)) return [url];
  if (/-w(400|600|1200)\.(webp|jpg)(\?|$)/i.test(url)) return [url];
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  if (!m) return [url];
  // الـsrc الافتراضي 600، والمتصفح بيختار 400 من الـsrcset على الشاشات
  // الصغيرة. لو نسخة ناقصة لصورة لسه ما اتعالجتش، الرجوع للأصل في صمت.
  return [
    `${m[1]}-w600.webp?v=${WEBP_VERSION}`,
    url,
  ];
}

// صور خارجية بمقاس في الرابط (Unsplash/Pexels: باراميتر w): الهيرو الافتراضي
// وصور أدمن من المواقع دي كانت بتنزّل w=1600 على الموبايل كمان لأن مفيش
// srcset لها. بنولّد نفس الرابط بعروض أصغر والمتصفح يختار على قد الشاشة؛
// باقي الباراميترات زي ما هي، وأي رابط تاني بيعدي من غير srcset.
function externalSrcSet(url: string, widths: number[]): string | undefined {
  let u: URL;
  try { u = new URL(url); } catch { return undefined; }
  if (!/^(images\.unsplash\.com|images\.pexels\.com)$/.test(u.hostname)) return undefined;
  if (!u.searchParams.has("w")) return undefined;
  return widths.map((w) => {
    const c = new URL(u.toString());
    c.searchParams.set("w", String(w));
    return `${srcsetUrl(c.toString())} ${w}w`;
  }).join(", ");
}

// نفس النسختين في srcset، عشان المتصفح يختار اللي يكفي الشاشة بدل ما ينزّل الأكبر.
export function cardSrcSet(url: string): string | undefined {
  if (!url || !url.includes(STORAGE)) return externalSrcSet(url, [320, 480, 640]);
  if (/-w(400|600|1200)\.(webp|jpg)(\?|$)/i.test(url)) return undefined;
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  if (!m) return undefined;
  return `${srcsetUrl(m[1])}-w400.webp?v=${WEBP_VERSION} 400w, ${srcsetUrl(m[1])}-w600.webp?v=${WEBP_VERSION} 600w`;
}

// الهيرو بيغطي عرض الشاشة كله: الموبايل بياخد w600 والديسكتوب/الريتينا w1200
// بدل الأصل الخام (الهيرو الحالي 253KB خام، ونسختاه 38KB و95KB).
// اللينك الخارجي أو اللي هو نسخة أصلًا بيرجع undefined وبيتعرض زي ما هو.
export function heroSrcSet(url: string): string | undefined {
  if (!url || !url.includes(STORAGE)) return externalSrcSet(url, [640, 960, 1280, 1600]);
  if (/-w(400|600|1200)\.(webp|jpg)(\?|$)/i.test(url)) return undefined;
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  if (!m) return undefined;
  return `${srcsetUrl(m[1])}-w600.webp?v=${WEBP_VERSION} 600w, ${srcsetUrl(m[1])}-w1200.webp?v=${WEBP_VERSION} 1200w`;
}

// صورة المشاركة (OG/JSON-LD): نسخة w1200 بدل الأصل الخام الثقيل (وسيط
// 648KB وأقصى 2.43MB حيًا، والنسخة موجودة لكل صورة). الأصل WebP أو
// الخارجي أو اللي هو نسخة أصلًا بيفضل زي ما هو.
export function shareImage(url: string | undefined): string | undefined {
  if (!url || !url.includes(STORAGE)) return url;
  if (/-w(400|600|1200)\.(webp|jpg)(\?|$)/i.test(url) || /\.webp$/i.test(url)) return url;
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  return m ? `${m[1]}-w1200.webp?v=${WEBP_VERSION}` : url;
}

export function variantSrc(url: string, size: ImgSize, format: VariantFormat = "jpg"): string {
  const candidates = variantCandidates(url, size);
  const wanted = candidates.find((c) => c.includes(`-w${WIDTH[size]}.${format}`));
  return wanted ?? candidates[0];
}

export const VARIANT_WIDTHS = WIDTH;
