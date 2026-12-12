// نسخ الصورة: الأصل بيفضل زي ما هو في مكانه، وجنبه نسختين JPEG بنفس الاسم:
//   <الاسم>-w1200.jpg  لصفحة المنتج (وأي مكان كبير)
//   <الاسم>-w600.jpg   للكارت في القوايم والصور الصغيرة
// اللينك اللي بيتسجل في القاعدة هو الأصل، فالنسخ بتتشتق من الاسم في أي وقت،
// ولو نسخة مش موجودة الصورة بترجع للأصل (ProductImage بيتعامل مع ده).
// نفس النظام بيشتغل على صور الـPOS وصور الشاشة، لأن الاتنين على نفس التخزين.

export type ImgSize = "hero" | "card";

const WIDTH: Record<ImgSize, number> = { hero: 1200, card: 600 };

// رقم نسخة الكاش: لما نسخة موجودة بتتستبدل بنفس الاسم، الرقم ده بيتغير عشان
// المتصفح والـCDN يجيبوا الجديدة فورًا بدل ما يفضلوا على القديمة ساعة.
const VERSION = "2";

// أي لينك على تخزين Supabase العام. اللينكات الخارجية بتفضل زي ما هي.
const STORAGE = "/storage/v1/object/public/";

export type VariantFormat = "webp" | "jpg";

// النسخ اللي بنجربها بالترتيب: نسخة JPEG المصرّفة، وبعدين الأصل. الكارت بياخد
// 600 في كل الحالات، وصفحة المنتج 1200، فالنسخة الصغيرة عمرها ما بتستخدم مكان
// الكبيرة. مفيش نسخة WebP على التخزين لأي صورة اختبرناها (7 صور)، فطلبها كان
// بيضيّع دورة كاملة فاشلة على كل صورة في الموقع قبل ما نوصل للـJPEG.
export function variantCandidates(url: string, size: ImgSize): string[] {
  if (!url || !url.includes(STORAGE)) return [url];
  if (/-w(600|1200)\.(webp|jpg)(\?|$)/i.test(url)) return [url]; // النسخة نفسها
  const m = /^(.*)\.[a-z0-9]+$/i.exec(url);
  if (!m) return [url];
  // الأصل WebP (زي اللي الـPOS بيرفعه 1200px) هو نفسه نسخة الكبير، فبياخده زي ما هو.
  if (size === "hero" && /\.webp$/i.test(url)) return [url];
  const base = `${m[1]}-w${WIDTH[size]}`;
  return [`${base}.jpg?v=${VERSION}`, url];
}

export function variantSrc(url: string, size: ImgSize, format: VariantFormat = "jpg"): string {
  const candidates = variantCandidates(url, size);
  const wanted = candidates.find((c) => c.includes(`-w${WIDTH[size]}.${format}`));
  return wanted ?? candidates[0];
}

export const VARIANT_WIDTHS = WIDTH;
